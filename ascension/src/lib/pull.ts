// Restore a signed-in user's data onto a fresh device. The plan's module
// list and reasons come from the server (what they were actually shown);
// everything schedule-related is re-derived locally from the content files.

import { library, ruleset } from '../content';
import { evaluate, focusCategories } from '../engine/ruleset';
import type { Answers, CategoryKey, PlanModule } from '../engine/types';
import { useApp, type Checkin, type EarnedAchievement, type PersistedState, type Photo, type TaskRow } from '../store';
import { supabase } from './supabase';

export async function pullFromCloud(userId: string): Promise<boolean> {
  if (!supabase) return false;
  const sb = supabase;
  const [profile, responses, plans, tasks, photos, checkins, achievements, reminders] = await Promise.all([
    sb.from('profiles').select('*').eq('id', userId).maybeSingle(),
    sb.from('assessment_responses').select('question_key, answer_value').eq('user_id', userId),
    sb.from('plans').select('*, plan_modules(*)').eq('user_id', userId).eq('status', 'active').order('generated_at', { ascending: false }).limit(1),
    sb.from('daily_tasks').select('*').eq('user_id', userId),
    sb.from('progress_photos').select('*').eq('user_id', userId),
    sb.from('milestone_checkins').select('*').eq('user_id', userId),
    sb.from('achievements').select('*').eq('user_id', userId),
    sb.from('reminders').select('*').eq('user_id', userId),
  ]);
  if (profile.error || !profile.data) return false;

  const answers: Answers = Object.fromEntries((responses.data ?? []).map((r) => [r.question_key, r.answer_value]));
  const evaluation = Object.keys(answers).length ? evaluate(ruleset, answers) : null;
  const p = profile.data;
  const current = useApp.getState();
  const taskKeyToModule = new Map(library.modules.flatMap((m) => m.tasks.map((t) => [t.key, m] as const)));

  const planRow = plans.data?.[0];
  const plan =
    planRow && evaluation
      ? {
          id: planRow.id as string,
          generated_at: planRow.generated_at as string,
          arc_length_days: planRow.arc_length_days as number,
          ruleset_version: planRow.ruleset_version as string,
          content_version: library.content_version,
          status: 'active' as const,
          modules: ((planRow.plan_modules ?? []) as { module_slug: string; phase_order: number; recommended_reason: string }[])
            .filter((pm) => library.modules.some((m) => m.slug === pm.module_slug))
            .sort((a, b) => library.modules.findIndex((m) => m.slug === a.module_slug) - library.modules.findIndex((m) => m.slug === b.module_slug))
            .map<PlanModule>((pm) => ({
              module_slug: pm.module_slug,
              phase: ruleset.phases[pm.phase_order]?.key ?? 'foundation',
              recommended_reason: pm.recommended_reason,
            })),
          focus_categories: focusCategories(evaluation) as CategoryKey[],
        }
      : null;

  const taskMap: Record<string, TaskRow> = {};
  for (const t of tasks.data ?? []) {
    const mod = taskKeyToModule.get(t.task_template_key);
    if (!mod) continue;
    const id = `${t.date}:${t.task_template_key}`;
    taskMap[id] = { id, date: t.date, task_key: t.task_template_key, module_slug: mod.slug, category: mod.category, status: t.status, completed_at: t.completed_at ?? undefined };
  }

  const next: Partial<PersistedState> = {
    profile: {
      ...(current.profile ?? { id: userId, createdAt: p.created_at, ageVerifiedAt: null, disclaimerAcceptedAt: null }),
      id: current.profile?.id ?? userId,
      displayName: p.display_name ?? '',
      dob: p.dob ?? current.profile?.dob ?? null,
      ageVerifiedAt: current.profile?.ageVerifiedAt ?? (p.dob ? p.created_at : null),
      disclaimerAcceptedAt: p.disclaimer_accepted_at ?? current.profile?.disclaimerAcceptedAt ?? null,
      timezone: p.timezone ?? current.profile?.timezone ?? 'UTC',
      startDate: p.start_date,
      photoConsentAt: p.photo_consent_at,
      photoMode: p.photo_mode ?? (p.photo_consent_at ? 'local' : null),
      createdAt: p.created_at,
    },
    answers,
    evaluation,
    plan,
    tasks: taskMap,
    // Local-only photos from another device can't be shown here, by design.
    photos: (photos.data ?? [])
      .filter((r) => !String(r.storage_path).startsWith('local://'))
      .map<Photo>((r) => ({
        id: r.id,
        pose: r.pose,
        takenOn: r.taken_on,
        milestoneDay: r.milestone_day,
        notes: r.notes ?? '',
        storage: 'cloud',
        path: r.storage_path,
        createdAt: r.created_at,
      })),
    checkins: Object.fromEntries(
      (checkins.data ?? []).map((c) => [
        c.day,
        { id: c.id, day: c.day, selfRatings: c.self_ratings, metrics: c.metrics ?? {}, reflection: c.reflection ?? '', photoIds: c.photo_ids ?? [], completedAt: c.completed_at } as Checkin,
      ]),
    ),
    achievements: Object.fromEntries(
      (achievements.data ?? []).map((a) => [
        a.achievement_key,
        { key: a.achievement_key, title: a.title, earnedAt: a.earned_at, metadata: a.metadata ?? { trigger: '' } } as EarnedAchievement,
      ]),
    ),
  };
  if (reminders.data?.length) {
    const r = { ...current.reminders };
    for (const row of reminders.data) {
      if (row.type === 'daily') r.daily = { ...r.daily, ...(row.schedule ?? {}), enabled: row.enabled };
      if (row.type === 'photo') r.photo = { enabled: row.enabled };
      if (row.type === 'milestone') r.milestone = { enabled: row.enabled };
    }
    next.reminders = r;
  }
  useApp.getState().hydrateFromCloud(next);
  return true;
}
