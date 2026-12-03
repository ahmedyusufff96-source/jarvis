// Derived, pure views over persisted state. Nothing here is stored.

import { library, ruleset } from '../content';
import type { ProgressFacts } from '../engine/achievements';
import { addDays, daysBetween, todayISO } from '../engine/dates';
import { dayCompletion, phaseForDay, tasksForDate } from '../engine/schedule';
import { computeStreak, type StreakState } from '../engine/streaks';
import type { CategoryKey, ScheduledTask, TaskRecord } from '../engine/types';
import type { PersistedState } from './types';

export function effectiveToday(s: Pick<PersistedState, 'settings'>, now = new Date()): string {
  return addDays(todayISO(now), s.settings.dayOffset || 0);
}

export function recordsOf(s: Pick<PersistedState, 'tasks'>): Record<string, TaskRecord> {
  return s.tasks as unknown as Record<string, TaskRecord>;
}

export function tasksOn(s: PersistedState, date: string): ScheduledTask[] {
  if (!s.plan || !s.profile?.startDate) return [];
  return tasksForDate(ruleset, library, s.plan, s.profile.startDate, date, recordsOf(s));
}

export function programDay(s: PersistedState, today = effectiveToday(s)): number {
  if (!s.profile?.startDate) return 0;
  return daysBetween(s.profile.startDate, today);
}

export function streakOf(s: PersistedState, today = effectiveToday(s)): StreakState {
  const start = s.profile?.startDate;
  if (!start || !s.plan) return computeStreak(today, today, () => false);
  const end = s.plan.arc_length_days;
  const last = daysBetween(start, today) > end ? addDays(start, end) : today;
  const records = recordsOf(s);
  return computeStreak(start, last, (d) => dayCompletion(tasksOn(s, d), records).counts);
}

export function factsOf(s: PersistedState, today = effectiveToday(s)): ProgressFacts {
  const streak = streakOf(s, today);
  const done = Object.values(s.tasks).filter((t) => t.status === 'done');
  const cats = [...new Set(done.map((t) => t.category))] as CategoryKey[];
  const day = programDay(s, today);
  return {
    tasksDone: done.length,
    longestStreak: streak.longest,
    showUpDays: streak.showUpDays,
    comebacks: streak.comebacks,
    milestonesDone: Object.values(s.checkins).map((c) => c!.day),
    categoriesTouched: cats,
    photos: s.photos.length,
    currentPhase: phaseForDay(ruleset, Math.max(0, day)).key,
    reflections: Object.values(s.checkins).filter((c) => (c?.reflection ?? '').trim().length > 0).length,
    modulesRead: s.modulesRead.length,
  };
}

/** Per-category completion counts for the last N days (for the Progress overview). */
export function categoryActivity(s: PersistedState, days = 14, today = effectiveToday(s)) {
  const out: Record<string, { done: number; total: number }> = {};
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    for (const t of tasksOn(s, d)) {
      const o = (out[t.category] ??= { done: 0, total: 0 });
      o.total += 1;
      if (s.tasks[t.id]?.status === 'done') o.done += 1;
    }
  }
  return out;
}

/** Day-by-day completion ratios for a heatmap. */
export function history(s: PersistedState, today = effectiveToday(s)) {
  const start = s.profile?.startDate;
  if (!start || !s.plan) return [];
  const total = Math.min(daysBetween(start, today), s.plan.arc_length_days);
  const records = recordsOf(s);
  const out: { date: string; ratio: number; counts: boolean; future: boolean }[] = [];
  for (let i = 0; i <= s.plan.arc_length_days; i++) {
    const d = addDays(start, i);
    if (i > total) {
      out.push({ date: d, ratio: 0, counts: false, future: true });
      continue;
    }
    const c = dayCompletion(tasksOn(s, d), records);
    out.push({ date: d, ratio: c.ratio, counts: c.counts, future: false });
  }
  return out;
}
