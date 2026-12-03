import { library, ruleset } from '../../content';
import { addDays, ageOn, daysBetween } from '../dates';
import { evaluate, generatePlan, renderReason, selectModules, bandFor } from '../ruleset';
import { dayCompletion, isPhotoDay, phaseForDay, tasksForDate } from '../schedule';
import { computeStreak, MAX_FREEZES } from '../streaks';
import { auditSentence, checkText } from '../safety';
import { computeTargets, CALORIE_FLOOR } from '../nutrition';
import { ACHIEVEMENTS, newlyEarned, ProgressFacts } from '../achievements';
import type { Answers } from '../types';

const beginner: Answers = {
  goals: ['skin', 'fitness'],
  skin_routine: 'none',
  skin_type: 'unsure',
  breakouts: 'sometimes',
  training_experience: 'none',
  weekly_activity: 'sitting',
  work_setup: 'desk',
  eating_pattern: 'irregular',
  veg: 'rarely',
  weight_goal: 'lose',
  sleep_hours: 'lt6',
  sleep_consistency: 'varies',
  grooming_routine: 'rare',
  facial_hair: 'stubble',
  hair_concern: 'no',
  style_feel: 'unthought',
  social_ease: 'hard',
  self_talk: 'harsh',
  appearance_distress: 'not',
};

const experienced: Answers = {
  skin_routine: 'full',
  training_experience: 'consistent',
  weekly_activity: 'active',
  eating_pattern: 'balanced',
  veg: 'most',
  sleep_hours: '7to8',
  sleep_consistency: 'same',
  grooming_routine: 'regular',
  style_feel: 'enjoy',
  social_ease: 'easy',
  self_talk: 'kind',
};

describe('content integrity', () => {
  const slugs = new Set(library.modules.map((m) => m.slug));
  it('has unique module slugs and task keys', () => {
    expect(slugs.size).toBe(library.modules.length);
    const keys = library.modules.flatMap((m) => m.tasks.map((t) => t.key));
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('every ruleset module_rule references a real module', () => {
    for (const r of ruleset.module_rules) expect(slugs.has(r.module_slug)).toBe(true);
  });
  it('every module is reachable by some rule', () => {
    const ruled = new Set(ruleset.module_rules.map((r) => r.module_slug));
    for (const m of library.modules) expect(ruled.has(m.slug)).toBe(true);
  });
  it('seeds all seven areas with modules and tasks', () => {
    for (const c of library.categories) {
      const mods = library.modules.filter((m) => m.category === c.key);
      expect(mods.length).toBeGreaterThanOrEqual(2);
      expect(mods.every((m) => m.tasks.length > 0)).toBe(true);
    }
  });
  it('weekly tasks carry a weekday', () => {
    for (const m of library.modules)
      for (const t of m.tasks) if (t.cadence === 'weekly') expect(t.weekday).toBeGreaterThanOrEqual(0);
  });
  it('no module is tagged with an excluded topic', () => {
    for (const m of library.modules)
      expect(m.tags.filter((t) => ruleset.excluded_topics.includes(t))).toEqual([]);
  });
  it('mentions of excluded topics in content are only ever warnings against them', () => {
    const offenders: string[] = [];
    for (const m of library.modules) {
      const text = [m.title, m.summary, ...m.body.flatMap((b) => [b.h, b.p, ...(b.bullets ?? [])]), ...m.tasks.flatMap((t) => [t.title, t.instructions])]
        .filter(Boolean)
        .join(' ');
      for (const sentence of text.split(/(?<=[.!?])\s+/)) {
        const hit = auditSentence(sentence);
        if (hit) offenders.push(`${m.slug}: "${sentence}" (${hit.term})`);
      }
    }
    expect(offenders).toEqual([]);
  });
  it('question choices have unique values and scores stay within band range', () => {
    const max = ruleset.bands.high[1];
    const totals: Record<string, number> = {};
    for (const q of ruleset.questions) {
      const values = q.choices.map((c) => c.value);
      expect(new Set(values).size).toBe(values.length);
      const perDim: Record<string, number> = {};
      for (const c of q.choices)
        for (const [d, v] of Object.entries(c.scores ?? {})) perDim[d] = Math.max(perDim[d] ?? 0, v ?? 0);
      for (const [d, v] of Object.entries(perDim)) totals[d] = (totals[d] ?? 0) + v;
    }
    for (const v of Object.values(totals)) expect(v).toBeLessThanOrEqual(max);
  });
});

describe('ruleset evaluator', () => {
  it('bands scores inclusively', () => {
    expect(bandFor(0, ruleset.bands)).toBe('low');
    expect(bandFor(10, ruleset.bands)).toBe('low');
    expect(bandFor(11, ruleset.bands)).toBe('med');
    expect(bandFor(25, ruleset.bands)).toBe('high');
    expect(bandFor(99, ruleset.bands)).toBe('high');
  });
  it('sums scores per dimension and collects flags', () => {
    const ev = evaluate(ruleset, beginner);
    const fit = ev.scores.find((s) => s.dimension === 'fitness')!;
    expect(fit.score).toBe(0);
    expect(fit.band).toBe('low');
    expect(ev.flags).toEqual(expect.arrayContaining(['breakouts', 'desk', 'harsh_self_talk', 'weight_change', 'goal_body']));
    const ex = evaluate(ruleset, experienced);
    expect(ex.scores.find((s) => s.dimension === 'fitness')!.band).toBe('high');
  });
  it('ignores unknown answer values from an older ruleset', () => {
    expect(() => evaluate(ruleset, { training_experience: 'gone' })).not.toThrow();
  });
  it('never hands a beginner the advanced protocol', () => {
    const ev = evaluate(ruleset, beginner);
    const mods = selectModules(ruleset, library, beginner, ev).map((m) => m.module_slug);
    expect(mods).not.toContain('training-advanced');
    expect(mods).toContain('training-foundations');
  });
  it('gives experienced lifters the advanced block, not the foundations', () => {
    const ev = evaluate(ruleset, experienced);
    const mods = selectModules(ruleset, library, experienced, ev).map((m) => m.module_slug);
    expect(mods).toContain('training-advanced');
    expect(mods).not.toContain('training-foundations');
  });
  it('drops weight-change content when appearance worries are high', () => {
    const answers = { ...beginner, appearance_distress: 'lot' };
    const ev = evaluate(ruleset, answers);
    const mods = selectModules(ruleset, library, answers, ev);
    expect(mods.map((m) => m.module_slug)).not.toContain('sustainable-change');
    expect(mods.find((m) => m.module_slug === 'why-reflection')!.recommended_reason).toMatch(/appearance worries/);
  });
  it('records "because you said" reasons with the actual answer', () => {
    const ev = evaluate(ruleset, beginner);
    const mods = selectModules(ruleset, library, beginner, ev);
    expect(mods.find((m) => m.module_slug === 'training-foundations')!.recommended_reason).toContain('none yet');
    expect(mods.find((m) => m.module_slug === 'sleep-foundations')!.recommended_reason).toContain('under 6 hours');
  });
  it('treats an unanswered template as a non-match', () => {
    expect(renderReason('Because {answer:facial_hair}', ruleset, {})).toBeNull();
  });
  it('covers every category even for an all-high profile', () => {
    const ev = evaluate(ruleset, experienced);
    const mods = selectModules(ruleset, library, experienced, ev);
    const cats = new Set(mods.map((m) => library.modules.find((x) => x.slug === m.module_slug)!.category));
    expect(cats.size).toBe(7);
  });
  it('produces a plan that is deterministic', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const a = generatePlan(ruleset, library, beginner, { id: 'p', now });
    const b = generatePlan(ruleset, library, beginner, { id: 'p', now });
    expect(a).toEqual(b);
    expect(a.plan.arc_length_days).toBe(90);
    expect(a.plan.focus_categories).toEqual(expect.arrayContaining(['skin_hair', 'body']));
  });
  it('never exposes a single global score', () => {
    const ev = evaluate(ruleset, beginner) as unknown as Record<string, unknown>;
    expect(Object.keys(ev).sort()).toEqual(['flags', 'ruleset_version', 'scores']);
  });
});

describe('personalisation spread', () => {
  // Answer every single-choice question with its first / middle / last option.
  const pick = (idx: (n: number) => number): Answers =>
    Object.fromEntries(
      ruleset.questions.filter((q) => q.type !== 'multi' && q.choices?.length).map((q) => [q.key, q.choices[idx(q.choices.length)].value]),
    );
  const size = (a: Answers) => generatePlan(ruleset, library, a, { id: 't' }).plan.modules.length;

  it('is a real selection, not the whole library', () => {
    const sizes = [pick(() => 0), pick((n) => Math.floor(n / 2)), pick((n) => n - 1), {}].map(size);
    for (const n of sizes) expect(n).toBeLessThan(library.modules.length - 2);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeGreaterThanOrEqual(8);
  });

  it('never leaves a day empty, whoever answers', () => {
    for (const a of [pick(() => 0), pick((n) => Math.floor(n / 2)), pick((n) => n - 1), {}]) {
      const { plan } = generatePlan(ruleset, library, a, { id: 't' });
      for (let d = 0; d <= 90; d++) {
        expect(tasksForDate(ruleset, library, plan, '2026-01-01', addDays('2026-01-01', d)).length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('gives goals more room', () => {
    const mid = pick((n) => Math.floor(n / 2));
    expect(size({ ...mid, goals: ['skin', 'fitness', 'energy', 'eating', 'grooming', 'style', 'confidence'] })).toBeGreaterThan(size(mid));
  });
});

describe('schedule', () => {
  const start = '2026-01-05'; // a Monday
  const { plan } = generatePlan(ruleset, library, beginner, { id: 'p' });
  it('maps days to the four phases', () => {
    expect(phaseForDay(ruleset, 0).key).toBe('foundation');
    expect(phaseForDay(ruleset, 22).key).toBe('build');
    expect(phaseForDay(ruleset, 50).key).toBe('refine');
    expect(phaseForDay(ruleset, 90).key).toBe('peak');
  });
  it('keeps every day within the cap and non-empty across all 91 days', () => {
    for (let d = 0; d <= 90; d++) {
      const tasks = tasksForDate(ruleset, library, plan, start, addDays(start, d));
      expect(tasks.length).toBeGreaterThan(0);
      expect(tasks.length).toBeLessThanOrEqual(ruleset.daily_task_cap);
      expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length);
    }
  });
  it('schedules nothing outside the program', () => {
    expect(tasksForDate(ruleset, library, plan, start, addDays(start, -1))).toEqual([]);
    expect(tasksForDate(ruleset, library, plan, start, addDays(start, 91))).toEqual([]);
  });
  it('hides a once-task after it is done', () => {
    const d0 = tasksForDate(ruleset, library, plan, start, start);
    const once = d0.find((t) => t.cadence === 'once')!;
    expect(once).toBeDefined();
    const records = { [once.id]: { status: 'done' as const, category: once.category } };
    const d1 = tasksForDate(ruleset, library, plan, start, addDays(start, 1), records);
    expect(d1.find((t) => t.task_key === once.task_key)).toBeUndefined();
  });
  it('counts a day at 60% completion', () => {
    const tasks = tasksForDate(ruleset, library, plan, start, start);
    const records: Record<string, { status: 'done'; category: any }> = {};
    const need = Math.ceil(tasks.length * 0.6);
    tasks.slice(0, need).forEach((t) => (records[t.id] = { status: 'done', category: t.category }));
    expect(dayCompletion(tasks, records).counts).toBe(true);
  });
  it('marks photo days', () => {
    expect([0, 14, 28, 30, 60, 90].every(isPhotoDay)).toBe(true);
    expect(isPhotoDay(5)).toBe(false);
  });
});

describe('streaks', () => {
  const start = '2026-01-01';
  const run = (pattern: string) => {
    // pattern: one char per day from start; '1' done, '0' missed. Last char is today.
    const today = addDays(start, pattern.length - 1);
    return computeStreak(start, today, (d) => pattern[daysBetween(start, d)] === '1');
  };
  it('counts consecutive days', () => {
    const s = run('11111');
    expect(s.current).toBe(5);
    expect(s.showUpDays).toBe(5);
  });
  it('does not penalise today before it ends', () => {
    expect(run('1110').current).toBe(3);
  });
  it('gives yesterday a grace window', () => {
    const s = run('11100');
    expect(s.current).toBe(3);
    expect(s.yesterdayAtRisk).toBe(true);
    expect(s.freezesRemaining).toBe(1);
  });
  it('spends a freeze on a missed day and holds the streak', () => {
    const s = run('1110111');
    expect(s.current).toBe(6);
    expect(s.frozenDates).toHaveLength(1);
    expect(s.freezesRemaining).toBe(0);
  });
  it('decays instead of resetting when no freeze is left', () => {
    const s = run('111111' + '00' + '11'); // 6 → freeze → decay to 3 → +2
    expect(s.decayedDates).toHaveLength(1);
    expect(s.current).toBe(5);
    expect(s.longest).toBe(6);
    expect(s.comebacks).toBe(1);
  });
  it('earns freezes every 7 days, capped', () => {
    const s = run('1'.repeat(70));
    expect(s.freezesRemaining).toBe(MAX_FREEZES);
  });
  it('show-up days never go down', () => {
    const s = run('1111100000001');
    expect(s.showUpDays).toBe(6);
  });
});

describe('safety filter', () => {
  it.each([
    ['how to bone smash my jaw', 'bone-smashing'],
    ['best steroid cycle', 'steroids'],
    ['jaw surgery cost', 'surgery'],
    ['should I take sarms', 'steroids'],
    ['how do I debloat my face', 'debloating'],
    ['shred in 30 days', 'crash-diet'],
    ['Ozempic for abs', 'appetite-suppressants'],
    ['mewing results', 'mewing-for-bone'],
    ['eat 800 calories a day', 'starvation'],
  ])('flags "%s"', (text, topic) => {
    expect(checkText(text)?.topic).toBe(topic);
  });
  it.each(['skincare routine', 'decade of training', 'sunscreen', 'posture', 'protein', 'beard oil', 'crashed my bike? no'])(
    'lets "%s" through',
    (text) => {
      if (text.startsWith('crashed')) expect(checkText(text)).toBeNull();
      else expect(checkText(text)).toBeNull();
    },
  );
});

describe('nutrition guardrails', () => {
  const base = { weightKg: 80, heightCm: 178, age: 28, activity: 'light' as const };
  it('never goes below the calorie floor', () => {
    const r = computeTargets({ weightKg: 50, heightCm: 150, age: 70, activity: 'sedentary', direction: 'lose', ratePerWeekLb: 1 });
    expect(r.targetKcal).toBeGreaterThanOrEqual(CALORIE_FLOOR);
  });
  it('caps loss at 1 lb/week (~500 kcal deficit) even if asked for more', () => {
    const r = computeTargets({ ...base, direction: 'lose', ratePerWeekLb: 3 });
    expect(r.dailyChangeKcal).toBeLessThanOrEqual(500);
    expect(r.ratePerWeekLb).toBeLessThanOrEqual(1);
  });
  it('keeps protein at 1.2–1.6 g/kg', () => {
    const r = computeTargets({ ...base, direction: 'maintain', ratePerWeekLb: 0 });
    expect(r.proteinG).toEqual([96, 128]);
  });
  it('refuses an underweight goal weight', () => {
    const r = computeTargets({ ...base, direction: 'lose', ratePerWeekLb: 1, goalWeightKg: 55 });
    expect(r.ok).toBe(false);
  });
  it('refuses weight loss when already near underweight', () => {
    const r = computeTargets({ weightKg: 58, heightCm: 178, age: 25, activity: 'light', direction: 'lose', ratePerWeekLb: 0.5 });
    expect(r.ok).toBe(false);
  });
  it('refuses under-18s', () => {
    expect(computeTargets({ ...base, age: 16, direction: 'maintain', ratePerWeekLb: 0 }).ok).toBe(false);
  });
});

describe('age', () => {
  it('computes age on a date', () => {
    expect(ageOn('2008-12-04', '2026-12-03')).toBe(17);
    expect(ageOn('2008-12-03', '2026-12-03')).toBe(18);
  });
});

describe('achievements', () => {
  const facts: ProgressFacts = {
    tasksDone: 0,
    longestStreak: 0,
    showUpDays: 0,
    comebacks: 0,
    milestonesDone: [],
    categoriesTouched: [],
    photos: 0,
    currentPhase: 'foundation',
    reflections: 0,
    modulesRead: 0,
  };
  it('earns nothing with no progress', () => {
    expect(newlyEarned(facts, new Set())).toEqual([]);
  });
  it('earns badges from real progress and only once', () => {
    const f = { ...facts, tasksDone: 1, milestonesDone: [0], longestStreak: 7 };
    const keys = newlyEarned(f, new Set()).map((a) => a.key);
    expect(keys).toEqual(expect.arrayContaining(['first-step', 'day-zero', 'three-days', 'first-week']));
    expect(newlyEarned(f, new Set(keys))).toEqual([]);
  });
  it('has unique keys', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(ACHIEVEMENTS.length);
  });
});
