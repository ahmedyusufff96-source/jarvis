// Ascension Record. Badges are earned only from real adherence and
// milestones. Evaluation is pure; the store persists the earned-at date the
// first time a badge's criteria are met.

import defs from '../content/achievements.json';
import type { CategoryKey, PhaseKey } from './types';

export type Criteria =
  | { type: 'tasks_done'; count: number }
  | { type: 'streak'; count: number }
  | { type: 'show_up_days'; count: number }
  | { type: 'milestone'; day: number }
  | { type: 'comeback' }
  | { type: 'all_categories' }
  | { type: 'photos'; count: number }
  | { type: 'phase_reached'; phase: PhaseKey }
  | { type: 'reflections'; count: number }
  | { type: 'modules_read'; count: number };

export interface AchievementDef {
  key: string;
  title: string;
  description: string;
  icon: string;
  criteria: Criteria;
}

export const ACHIEVEMENTS = defs.achievements as AchievementDef[];

export interface ProgressFacts {
  tasksDone: number;
  longestStreak: number;
  showUpDays: number;
  comebacks: number;
  milestonesDone: number[];
  categoriesTouched: CategoryKey[];
  photos: number;
  currentPhase: PhaseKey;
  reflections: number;
  modulesRead: number;
}

const PHASES: PhaseKey[] = ['foundation', 'build', 'refine', 'peak'];
const ALL_CATEGORIES = 7;

export function progressFor(c: Criteria, f: ProgressFacts): { met: boolean; value: number; target: number } {
  switch (c.type) {
    case 'tasks_done':
      return { met: f.tasksDone >= c.count, value: f.tasksDone, target: c.count };
    case 'streak':
      return { met: f.longestStreak >= c.count, value: f.longestStreak, target: c.count };
    case 'show_up_days':
      return { met: f.showUpDays >= c.count, value: f.showUpDays, target: c.count };
    case 'milestone': {
      const met = f.milestonesDone.includes(c.day);
      return { met, value: met ? 1 : 0, target: 1 };
    }
    case 'comeback':
      return { met: f.comebacks > 0, value: Math.min(f.comebacks, 1), target: 1 };
    case 'all_categories':
      return { met: f.categoriesTouched.length >= ALL_CATEGORIES, value: f.categoriesTouched.length, target: ALL_CATEGORIES };
    case 'photos':
      return { met: f.photos >= c.count, value: f.photos, target: c.count };
    case 'phase_reached': {
      const met = PHASES.indexOf(f.currentPhase) >= PHASES.indexOf(c.phase);
      return { met, value: met ? 1 : 0, target: 1 };
    }
    case 'reflections':
      return { met: f.reflections >= c.count, value: f.reflections, target: c.count };
    case 'modules_read':
      return { met: f.modulesRead >= c.count, value: f.modulesRead, target: c.count };
  }
}

/** Short, factual description of what triggered a badge, stored as metadata. */
export function triggerSummary(c: Criteria, f: ProgressFacts): string {
  switch (c.type) {
    case 'tasks_done':
      return `${f.tasksDone} action${f.tasksDone === 1 ? '' : 's'} completed`;
    case 'streak':
      return `Longest streak: ${f.longestStreak} days`;
    case 'show_up_days':
      return `${f.showUpDays} showing-up day${f.showUpDays === 1 ? '' : 's'}`;
    case 'milestone':
      return `Day ${c.day} check-in completed`;
    case 'comeback':
      return 'Back on track after a break';
    case 'all_categories':
      return 'Actions completed in all seven areas';
    case 'photos':
      return `${f.photos} private progress photo${f.photos === 1 ? '' : 's'}`;
    case 'phase_reached':
      return `Reached the ${c.phase[0].toUpperCase()}${c.phase.slice(1)} phase`;
    case 'reflections':
      return `${f.reflections} check-in reflections written`;
    case 'modules_read':
      return `${f.modulesRead} modules read`;
  }
}

export function newlyEarned(facts: ProgressFacts, alreadyEarned: Set<string>): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !alreadyEarned.has(a.key) && progressFor(a.criteria, facts).met);
}
