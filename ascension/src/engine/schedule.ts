// Which actions appear on a given program day. Pure and deterministic, so the
// checklist can be rebuilt offline from the plan alone.

import { addDays, daysBetween, weekday } from './dates';
import type {
  ContentLibrary,
  Module,
  PhaseDef,
  PhaseKey,
  Plan,
  Ruleset,
  ScheduledTask,
  TaskRecord,
} from './types';

export function dayNumber(startDate: string, date: string): number {
  return daysBetween(startDate, date);
}

export function phaseForDay(ruleset: Ruleset, day: number): PhaseDef {
  const clamped = Math.max(0, Math.min(day, ruleset.phases[ruleset.phases.length - 1].end_day));
  return ruleset.phases.find((p) => clamped >= p.start_day && clamped <= p.end_day) ?? ruleset.phases[0];
}

const PHASE_ORDER: PhaseKey[] = ['foundation', 'build', 'refine', 'peak'];
const phaseIdx = (p: PhaseKey) => PHASE_ORDER.indexOf(p);

interface Candidate {
  task: ScheduledTask;
  priority: number;
}

/**
 * Tasks for `date`. A module is active from its phase onward:
 *  - in its own phase every task schedules;
 *  - in later phases only `carry` tasks keep scheduling (keystone habits);
 *  - `once` tasks appear from the phase start and persist until done, up to a window.
 * The day is capped (ruleset.daily_task_cap) by priority, so it stays low-effort.
 */
export function tasksForDate(
  ruleset: Ruleset,
  library: ContentLibrary,
  plan: Plan,
  startDate: string,
  date: string,
  records: Record<string, TaskRecord | undefined> = {},
): ScheduledTask[] {
  const day = dayNumber(startDate, date);
  if (day < 0 || day > plan.arc_length_days) return [];
  const phase = phaseForDay(ruleset, day);
  const bySlug = new Map(library.modules.map((m) => [m.slug, m]));
  const wd = weekday(date);
  const candidates: Candidate[] = [];

  plan.modules.forEach((pm, order) => {
    const mod = bySlug.get(pm.module_slug);
    if (!mod) return;
    const modPhase = ruleset.phases.find((p) => p.key === pm.phase) ?? ruleset.phases[0];
    if (phaseIdx(pm.phase) > phaseIdx(phase.key)) return;
    const inOwnPhase = pm.phase === phase.key;

    for (const t of mod.tasks) {
      if (!inOwnPhase && !t.carry) continue;
      let include = false;
      if (t.cadence === 'daily') include = true;
      else if (t.cadence === 'weekly') include = t.weekday === wd;
      else if (t.cadence === 'once') {
        if (!inOwnPhase) continue;
        const firstDay = modPhase.start_day;
        const sinceFirst = day - firstDay;
        if (sinceFirst < 0 || sinceFirst >= ruleset.once_task_window_days) continue;
        // Hide on later days if it was completed on any earlier day.
        const doneEarlier = Array.from({ length: sinceFirst }, (_, i) =>
          records[`${addDays(startDate, firstDay + i)}:${t.key}`],
        ).some((r) => r?.status === 'done');
        include = !doneEarlier;
      }
      if (!include) continue;

      let priority = 0;
      if (t.cadence === 'once') priority += 25;
      if (t.carry) priority += 30;
      if (inOwnPhase) priority += 20;
      if (plan.focus_categories.includes(mod.category)) priority += 15;
      if (mod.tags.includes('core')) priority += 10;
      priority -= order * 0.01; // stable tie-break by curriculum order

      candidates.push({ task: toScheduled(date, mod, t), priority });
    }
  });

  candidates.sort((a, b) => b.priority - a.priority);
  // Keystone habits first; at most a couple of one-offs a day so the
  // recurring basics are never crowded out.
  const once = candidates.filter((c) => c.task.cadence === 'once');
  const recurring = candidates.filter((c) => c.task.cadence !== 'once');
  const chosen = once.slice(0, ruleset.max_once_per_day);
  for (const c of recurring) if (chosen.length < ruleset.daily_task_cap) chosen.push(c);
  for (const c of once.slice(ruleset.max_once_per_day)) if (chosen.length < ruleset.daily_task_cap) chosen.push(c);
  chosen.sort((a, b) => b.priority - a.priority);
  const picked = chosen.map((c) => c.task);
  // Anything the user already ticked stays visible, even if the cap would drop it.
  for (const c of candidates) {
    if (!chosen.includes(c) && records[c.task.id]?.status === 'done') picked.push(c.task);
  }
  return picked;
}

function toScheduled(date: string, mod: Module, t: Module['tasks'][number]): ScheduledTask {
  return {
    id: `${date}:${t.key}`,
    date,
    task_key: t.key,
    module_slug: mod.slug,
    category: mod.category,
    title: t.title,
    instructions: t.instructions,
    est_minutes: t.est_minutes,
    cadence: t.cadence,
  };
}

/** Fraction of a day's tasks completed. A day "counts" at SHOW_UP_THRESHOLD. */
export const SHOW_UP_THRESHOLD = 0.6;

export function dayCompletion(tasks: ScheduledTask[], records: Record<string, TaskRecord | undefined>) {
  if (!tasks.length) return { done: 0, total: 0, ratio: 0, counts: false };
  const done = tasks.filter((t) => records[t.id]?.status === 'done').length;
  const ratio = done / tasks.length;
  return { done, total: tasks.length, ratio, counts: ratio >= SHOW_UP_THRESHOLD };
}

export const MILESTONE_DAYS = [0, 30, 60, 90] as const;
export type MilestoneDay = (typeof MILESTONE_DAYS)[number];

export function nextMilestone(day: number): MilestoneDay | null {
  return MILESTONE_DAYS.find((m) => m > day) ?? null;
}

/** Photo days: Day 0, every 14 days, and every milestone. */
export function isPhotoDay(day: number): boolean {
  return day >= 0 && day <= 90 && (day % 14 === 0 || (MILESTONE_DAYS as readonly number[]).includes(day));
}
