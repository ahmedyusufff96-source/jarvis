import type { Answers, CategoryKey, Evaluation, Plan, TaskStatus } from '../engine/types';
import type { TargetInput, TargetResult } from '../engine/nutrition';

export type PhotoMode = 'cloud' | 'local' | 'none';
export type Pose = 'front' | 'side' | 'face';

export interface Profile {
  id: string;
  displayName: string;
  dob: string | null;
  ageVerifiedAt: string | null;
  disclaimerAcceptedAt: string | null;
  timezone: string;
  startDate: string | null;
  photoConsentAt: string | null;
  photoMode: PhotoMode | null;
  createdAt: string;
}

export interface TaskRow {
  id: string; // `${date}:${task_key}`
  date: string;
  task_key: string;
  module_slug: string;
  category: CategoryKey;
  status: TaskStatus;
  completed_at?: string;
}

export interface Photo {
  id: string;
  pose: Pose;
  takenOn: string;
  milestoneDay: number | null;
  notes: string;
  storage: 'local' | 'cloud';
  /** local: file URI on device. cloud: `<user_id>/<file>` in the private bucket. */
  path: string;
  createdAt: string;
}

export interface SelfRatings {
  energy: number;
  sleep: number;
  confidence: number;
  routine: number;
  skin: number;
  fitness: number;
}

export interface Checkin {
  id: string;
  day: 0 | 30 | 60 | 90;
  selfRatings: SelfRatings;
  metrics: { weightKg?: number; waistCm?: number; pushups?: number; sleepHours?: number };
  reflection: string;
  photoIds: string[];
  completedAt: string;
}

export interface EarnedAchievement {
  key: string;
  title: string;
  earnedAt: string;
  metadata: { trigger: string };
}

export interface Reminders {
  daily: { enabled: boolean; hour: number; minute: number };
  photo: { enabled: boolean };
  milestone: { enabled: boolean };
}

export interface SavedTargets {
  input: TargetInput;
  result: TargetResult;
  savedAt: string;
}

export interface DeficitCheck {
  date: string;
  answers: Record<string, boolean>;
}

export interface Settings {
  biometricLock: boolean;
  haptics: boolean;
  /** Developer/demo: shift "today" by N days. Hidden outside __DEV__. */
  dayOffset: number;
}

export interface AuthState {
  mode: 'local' | 'cloud';
  userId: string | null;
  email: string | null;
}

export interface PersistedState {
  schemaVersion: number;
  profile: Profile | null;
  answers: Answers;
  evaluation: Evaluation | null;
  plan: Plan | null;
  tasks: Record<string, TaskRow>;
  modulesRead: string[];
  photos: Photo[];
  checkins: Partial<Record<0 | 30 | 60 | 90, Checkin>>;
  achievements: Record<string, EarnedAchievement>;
  reminders: Reminders;
  settings: Settings;
  targets: SavedTargets | null;
  deficitChecks: DeficitCheck[];
  auth: AuthState;
  /** Set when a date of birth under 18 was entered; onboarding stays closed. */
  ageBlocked: boolean;
  /** Achievement keys earned but not yet celebrated in the UI. */
  celebrate: string[];
}
