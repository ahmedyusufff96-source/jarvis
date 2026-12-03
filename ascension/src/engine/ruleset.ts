// The personalization engine: deterministic, transparent, no ML.
// answers → per-dimension scores → bands → modules (with "because you said…").

import type {
  Answers,
  Band,
  CategoryKey,
  Condition,
  ContentLibrary,
  Dimension,
  DimensionScore,
  Evaluation,
  Module,
  Plan,
  PlanModule,
  Ruleset,
} from './types';

export function bandFor(score: number, bands: Ruleset['bands']): Band {
  // Bands are inclusive ranges; anything above the top band clamps to high.
  for (const b of ['low', 'med', 'high'] as Band[]) {
    const [lo, hi] = bands[b];
    if (score >= lo && score <= hi) return b;
  }
  return score < bands.low[0] ? 'low' : 'high';
}

function asArray(v: string | string[] | undefined): string[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

export function evaluate(ruleset: Ruleset, answers: Answers): Evaluation {
  const totals = Object.fromEntries(ruleset.dimensions.map((d) => [d, 0])) as Record<Dimension, number>;
  const flags = new Set<string>();

  for (const q of ruleset.questions) {
    for (const value of asArray(answers[q.key])) {
      const choice = q.choices.find((c) => c.value === value);
      if (!choice) continue; // stale answer from an older ruleset — ignore, don't crash
      for (const [dim, pts] of Object.entries(choice.scores ?? {})) {
        if (dim in totals) totals[dim as Dimension] += pts ?? 0;
      }
      for (const f of choice.flags ?? []) flags.add(f);
    }
  }

  const scores: DimensionScore[] = ruleset.dimensions.map((dimension) => ({
    dimension,
    score: totals[dimension],
    band: bandFor(totals[dimension], ruleset.bands),
  }));

  return { ruleset_version: ruleset.ruleset_version, scores, flags: [...flags].sort() };
}

export function conditionMatches(cond: Condition, ev: Evaluation): boolean {
  if (cond.always) return true;
  let constrained = false;
  if (cond.flags) {
    constrained = true;
    if (!cond.flags.every((f) => ev.flags.includes(f))) return false;
  }
  for (const s of ev.scores) {
    const allowed = cond[s.dimension];
    if (allowed) {
      constrained = true;
      if (!allowed.includes(s.band)) return false;
    }
  }
  return constrained;
}

/** Fills `{answer:key}` with the chosen label(s), lower-cased. Returns null if any is unanswered. */
export function renderReason(template: string, ruleset: Ruleset, answers: Answers): string | null {
  let unresolved = false;
  const out = template.replace(/\{answer:([a-z0-9_]+)\}/g, (_, key: string) => {
    const q = ruleset.questions.find((x) => x.key === key);
    const values = asArray(answers[key]);
    const labels = values
      .map((v) => q?.choices.find((c) => c.value === v)?.label)
      .filter((l): l is string => !!l);
    if (!labels.length) {
      unresolved = true;
      return '';
    }
    return labels.join(', ').toLowerCase();
  });
  return unresolved ? null : out;
}

export function isExcluded(mod: Module, ruleset: Ruleset, ev: Evaluation): string | null {
  if (mod.tags.some((t) => ruleset.excluded_topics.includes(t))) return 'excluded topic';
  for (const ex of ruleset.exclusions) {
    if (mod.tags.some((t) => ex.never_select_module_tagged.includes(t)) && conditionMatches(ex.when, ev)) {
      return ex.why ?? 'excluded by rule';
    }
  }
  return null;
}

const FOCUS_FLAG_PREFIX = 'goal_';

export function selectModules(
  ruleset: Ruleset,
  library: ContentLibrary,
  answers: Answers,
  ev: Evaluation,
): PlanModule[] {
  const bySlug = new Map(library.modules.map((m) => [m.slug, m]));
  const chosen = new Map<string, PlanModule>();

  for (const rule of ruleset.module_rules) {
    if (chosen.has(rule.module_slug)) continue; // first matching rule wins (most specific first)
    const mod = bySlug.get(rule.module_slug);
    if (!mod) continue;
    if (!conditionMatches(rule.select_when, ev)) continue;
    if (isExcluded(mod, ruleset, ev)) continue;
    const reason = renderReason(rule.reason_text, ruleset, answers);
    if (reason === null) continue;
    chosen.set(mod.slug, { module_slug: mod.slug, phase: mod.phase, recommended_reason: reason });
  }

  if (ruleset.ensure_every_category) {
    for (const cat of library.categories) {
      const has = [...chosen.values()].some((pm) => bySlug.get(pm.module_slug)?.category === cat.key);
      if (has) continue;
      const fallback = library.modules.find(
        (m) => m.category === cat.key && m.difficulty === 'beginner' && !isExcluded(m, ruleset, ev),
      );
      if (fallback) {
        chosen.set(fallback.slug, {
          module_slug: fallback.slug,
          phase: fallback.phase,
          recommended_reason: `So ${cat.title.toLowerCase()} gets a little attention too — you're already in good shape here.`,
        });
      }
    }
  }

  // Daily anchor: a plan made only of weekly and one-off work leaves empty
  // days, so top up with keystone habits until enough daily tasks carry
  // through all four phases.
  const anchor = ruleset.daily_anchor;
  if (anchor) {
    const carryDaily = () =>
      [...chosen.keys()].reduce(
        (n, slug) => n + (bySlug.get(slug)?.tasks.filter((t) => t.cadence === 'daily' && t.carry).length ?? 0),
        0,
      );
    for (const slug of anchor.modules) {
      if (carryDaily() >= anchor.min_carry_daily_tasks) break;
      const mod = bySlug.get(slug);
      if (!mod || chosen.has(slug) || isExcluded(mod, ruleset, ev)) continue;
      chosen.set(slug, { module_slug: slug, phase: mod.phase, recommended_reason: anchor.reason });
    }
  }

  // Keep library order (which is phase-then-curriculum order) for a stable, readable plan.
  return library.modules.filter((m) => chosen.has(m.slug)).map((m) => chosen.get(m.slug)!);
}

export function focusCategories(ev: Evaluation): CategoryKey[] {
  return ev.flags
    .filter((f) => f.startsWith(FOCUS_FLAG_PREFIX))
    .map((f) => f.slice(FOCUS_FLAG_PREFIX.length) as CategoryKey);
}

export function generatePlan(
  ruleset: Ruleset,
  library: ContentLibrary,
  answers: Answers,
  opts: { id: string; now?: Date } ,
): { plan: Plan; evaluation: Evaluation } {
  const evaluation = evaluate(ruleset, answers);
  const modules = selectModules(ruleset, library, answers, evaluation);
  const last = ruleset.phases[ruleset.phases.length - 1];
  return {
    evaluation,
    plan: {
      id: opts.id,
      generated_at: (opts.now ?? new Date()).toISOString(),
      arc_length_days: last.end_day,
      ruleset_version: ruleset.ruleset_version,
      content_version: library.content_version,
      status: 'active',
      modules,
      focus_categories: focusCategories(evaluation),
    },
  };
}

/** Human, descriptive profile lines — never a number. */
export function profileLines(ruleset: Ruleset, ev: Evaluation) {
  return ev.scores.map((s) => ({
    dimension: s.dimension,
    label: ruleset.dimension_labels[s.dimension],
    description: ruleset.band_labels[s.dimension][s.band],
    band: s.band,
  }));
}
