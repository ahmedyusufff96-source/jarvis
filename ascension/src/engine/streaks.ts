// Forgiving streaks. Derived from history (never mutated in place), so they
// can't drift and can be recomputed after a sync.
//
//  - Grace window: yesterday can still be ticked off until today ends, so a
//    missed yesterday is "pending", not a break.
//  - Freezes: start with 1, earn 1 per 7 consecutive days (max 3). A freeze
//    is spent automatically on a missed day and the streak holds.
//  - Decay, not reset: a miss with no freeze halves the streak.
//  - Show-up days only ever go up. That's the number we lead with.

import { addDays, daysBetween } from './dates';

export const STARTING_FREEZES = 1;
export const MAX_FREEZES = 3;
export const FREEZE_EVERY = 7;

export interface StreakState {
  current: number;
  longest: number;
  freezesRemaining: number;
  frozenDates: string[];
  decayedDates: string[];
  showUpDays: number;
  comebacks: number;
  lastCompletedDate: string | null;
  /** End of the window in which yesterday can still be completed. */
  graceUntil: string | null;
  /** Yesterday isn't done yet but can still be saved. */
  yesterdayAtRisk: boolean;
  /** The most recent thing that happened, for copy. */
  lastEvent: 'none' | 'counted' | 'froze' | 'decayed' | 'comeback';
}

export function computeStreak(
  startDate: string,
  today: string,
  counts: (date: string) => boolean,
  isScheduled: (date: string) => boolean = () => true,
): StreakState {
  const s: StreakState = {
    current: 0,
    longest: 0,
    freezesRemaining: STARTING_FREEZES,
    frozenDates: [],
    decayedDates: [],
    showUpDays: 0,
    comebacks: 0,
    lastCompletedDate: null,
    graceUntil: null,
    yesterdayAtRisk: false,
    lastEvent: 'none',
  };
  const total = daysBetween(startDate, today);
  if (total < 0) return s;

  let run = 0; // consecutive counted days, for freeze earning
  let awaitingComeback = false;

  const count = (d: string) => {
    s.current += 1;
    s.showUpDays += 1;
    s.longest = Math.max(s.longest, s.current);
    s.lastCompletedDate = d;
    run += 1;
    if (run % FREEZE_EVERY === 0) s.freezesRemaining = Math.min(MAX_FREEZES, s.freezesRemaining + 1);
    if (awaitingComeback) {
      s.comebacks += 1;
      awaitingComeback = false;
      s.lastEvent = 'comeback';
    } else {
      s.lastEvent = 'counted';
    }
  };

  for (let i = 0; i <= total; i++) {
    const d = addDays(startDate, i);
    if (!isScheduled(d)) continue;
    const isToday = i === total;
    const isYesterday = i === total - 1;

    if (counts(d)) {
      count(d);
      continue;
    }
    if (isToday) continue; // today isn't over
    if (isYesterday) {
      s.yesterdayAtRisk = true;
      s.graceUntil = today;
      continue; // grace window: not a miss yet
    }
    run = 0;
    if (s.freezesRemaining > 0) {
      s.freezesRemaining -= 1;
      s.frozenDates.push(d);
      s.lastEvent = 'froze';
    } else {
      if (s.current > 0) {
        s.current = Math.floor(s.current / 2);
        s.decayedDates.push(d);
        s.lastEvent = 'decayed';
      }
      awaitingComeback = s.showUpDays > 0;
    }
  }
  return s;
}

/** Encouraging, never shaming, copy for the streak state. */
export function streakMessage(s: StreakState): string {
  if (s.yesterdayAtRisk) return "Yesterday's still open — you can tick it off until midnight.";
  switch (s.lastEvent) {
    case 'comeback':
      return 'Welcome back. Picking it up again is the whole skill.';
    case 'decayed':
      return "A break happens. Your streak eased off rather than resetting — today's a good day to restart.";
    case 'froze':
      return 'A streak freeze covered a missed day. Nothing lost.';
    case 'counted':
      return s.current >= 7 ? 'Steady. This is what consistency looks like.' : 'Every day counts. Keep it small and keep it going.';
    default:
      return 'Your first day. Small actions, done often.';
  }
}
