// Shared domain types. Mirror the Supabase schema in supabase/migrations.

export type Dimension = 'skin' | 'fitness' | 'grooming' | 'diet' | 'sleep' | 'confidence' | 'style';
export type Band = 'low' | 'med' | 'high';
export type CategoryKey =
  | 'starting_point'
  | 'mindset'
  | 'facial'
  | 'body'
  | 'diet'
  | 'skin_hair'
  | 'style';
export type PhaseKey = 'foundation' | 'build' | 'refine' | 'peak';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type Cadence = 'daily' | 'weekly' | 'once';

export interface BodyBlock {
  h?: string;
  p?: string;
  bullets?: string[];
}

export interface TaskTemplate {
  key: string;
  title: string;
  cadence: Cadence;
  /** 0 = Sunday … 6 = Saturday; weekly tasks only. */
  weekday?: number;
  est_minutes: number;
  instructions: string;
  /** Keep scheduling this task in later phases (a keystone habit). */
  carry?: boolean;
}

export interface Module {
  slug: string;
  title: string;
  category: CategoryKey;
  phase: PhaseKey;
  difficulty: Difficulty;
  tags: string[];
  minutes: number;
  summary: string;
  body: BodyBlock[];
  source: string;
  tasks: TaskTemplate[];
}

export interface ContentLibrary {
  content_version: string;
  categories: { key: CategoryKey; title: string; blurb: string }[];
  modules: Module[];
}

export interface Choice {
  value: string;
  label: string;
  scores?: Partial<Record<Dimension, number>>;
  flags?: string[];
}

export interface Question {
  key: string;
  type?: 'single' | 'multi';
  prompt: string;
  why: string;
  skippable?: boolean;
  choices: Choice[];
}

export type Condition = { always?: boolean; flags?: string[] } & Partial<Record<Dimension, Band[]>>;

export interface ModuleRule {
  module_slug: string;
  select_when: Condition;
  reason_text: string;
}

export interface Exclusion {
  never_select_module_tagged: string[];
  when: Condition;
  why?: string;
}

export interface PhaseDef {
  key: PhaseKey;
  title: string;
  start_day: number;
  end_day: number;
  intent: string;
}

export interface Ruleset {
  ruleset_version: string;
  dimensions: Dimension[];
  dimension_labels: Record<Dimension, string>;
  bands: Record<Band, [number, number]>;
  band_labels: Record<Dimension, Record<Band, string>>;
  questions: Question[];
  module_rules: ModuleRule[];
  exclusions: Exclusion[];
  excluded_topics: string[];
  ensure_every_category: boolean;
  phases: PhaseDef[];
  daily_task_cap: number;
  max_once_per_day: number;
  /** Every plan keeps at least this many carry-forward daily habits, so no day is empty. */
  daily_anchor?: { min_carry_daily_tasks: number; modules: string[]; reason: string };
  once_task_window_days: number;
}

/** question_key → chosen value (single) or values (multi). Missing = skipped. */
export type Answers = Record<string, string | string[] | undefined>;

export interface DimensionScore {
  dimension: Dimension;
  score: number;
  band: Band;
}

export interface Evaluation {
  ruleset_version: string;
  scores: DimensionScore[];
  flags: string[];
}

export interface PlanModule {
  module_slug: string;
  phase: PhaseKey;
  recommended_reason: string;
}

export interface Plan {
  id: string;
  generated_at: string;
  arc_length_days: number;
  ruleset_version: string;
  content_version: string;
  status: 'active' | 'archived';
  modules: PlanModule[];
  /** Categories the user chose as focus areas — they get priority in the daily cap. */
  focus_categories: CategoryKey[];
}

export type TaskStatus = 'pending' | 'done' | 'skipped';

export interface ScheduledTask {
  /** Stable id: `${date}:${task_key}` */
  id: string;
  date: string;
  task_key: string;
  module_slug: string;
  category: CategoryKey;
  title: string;
  instructions: string;
  est_minutes: number;
  cadence: Cadence;
}

export interface TaskRecord {
  status: TaskStatus;
  completed_at?: string;
  category: CategoryKey;
}
