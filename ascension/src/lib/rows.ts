// Local state → Supabase rows (supabase/migrations/0001_init.sql), and back.
// One place for the mapping so per-action sync and full push/pull agree.

import { ruleset } from '../content';
import { phaseForDay } from '../engine/schedule';
import type { Answers, Evaluation, Plan } from '../engine/types';
import { programDay, streakOf } from '../store/derived';
import type { Checkin, EarnedAchievement, PersistedState, Photo, Reminders, TaskRow } from '../store/types';
import type { Op } from './sync';

const up = (table: string, onConflict: string, row: Record<string, unknown>): Op => ({ kind: 'upsert', table, onConflict, row });

export function profileOps(s: PersistedState, uid: string): Op[] {
  if (!s.profile) return [];
  return [
    up('profiles', 'id', {
      id: uid,
      display_name: s.profile.displayName,
      dob: s.profile.dob,
      goals: Array.isArray(s.answers.goals) ? s.answers.goals : [],
      timezone: s.profile.timezone,
      start_date: s.profile.startDate,
      current_phase: s.profile.startDate ? phaseForDay(ruleset, Math.max(0, programDay(s))).key : null,
      photo_consent_at: s.profile.photoConsentAt,
      photo_mode: s.profile.photoMode === 'none' ? null : s.profile.photoMode,
      disclaimer_accepted_at: s.profile.disclaimerAcceptedAt,
    }),
  ];
}

export function assessmentOps(answers: Answers, ev: Evaluation, uid: string, at: string): Op[] {
  return [
    ...Object.entries(answers).map(([question_key, answer_value]) =>
      up('assessment_responses', 'user_id,question_key', {
        user_id: uid,
        version: ruleset.ruleset_version,
        question_key,
        answer_value,
        answered_at: at,
      }),
    ),
    ...ev.scores.map((sc) =>
      up('assessment_scores', 'user_id,dimension', { user_id: uid, dimension: sc.dimension, score: sc.score, band: sc.band, computed_at: at }),
    ),
  ];
}

export function planOps(plan: Plan, uid: string): Op[] {
  return [
    up('plans', 'id', {
      id: plan.id,
      user_id: uid,
      generated_at: plan.generated_at,
      arc_length_days: plan.arc_length_days,
      ruleset_version: plan.ruleset_version,
      status: plan.status,
    }),
    ...ruleset.phases.map((ph, i) =>
      up('plan_phases', 'plan_id,sort_order', { plan_id: plan.id, user_id: uid, sort_order: i, title: ph.title, start_day: ph.start_day, end_day: ph.end_day }),
    ),
    ...plan.modules.map((pm) =>
      up('plan_modules', 'plan_id,module_slug', {
        plan_id: plan.id,
        user_id: uid,
        module_slug: pm.module_slug,
        phase_order: ruleset.phases.findIndex((ph) => ph.key === pm.phase),
        recommended_reason: pm.recommended_reason,
      }),
    ),
  ];
}

export function taskOp(t: TaskRow, planId: string | null, uid: string): Op {
  return up('daily_tasks', 'user_id,date,task_template_key', {
    user_id: uid,
    plan_id: planId,
    task_template_key: t.task_key,
    date: t.date,
    status: t.status,
    completed_at: t.completed_at ?? null,
  });
}

export function streakOp(s: PersistedState, uid: string): Op {
  const st = streakOf(s);
  return up('habit_streaks', 'user_id,habit_key', {
    user_id: uid,
    habit_key: 'daily_protocol',
    current_streak: st.current,
    longest_streak: st.longest,
    last_completed_date: st.lastCompletedDate,
    freezes_remaining: st.freezesRemaining,
    grace_until: st.graceUntil,
  });
}

export function photoOp(p: Photo, uid: string): Op {
  return up('progress_photos', 'id', {
    id: p.id,
    user_id: uid,
    // Local-only photos sync a reference, never the file or its device path.
    storage_path: p.storage === 'cloud' ? p.path : `local://${p.id}`,
    pose: p.pose,
    taken_on: p.takenOn,
    milestone_day: p.milestoneDay,
    notes: p.notes,
  });
}

export function checkinOp(c: Checkin, uid: string): Op {
  return up('milestone_checkins', 'user_id,day', {
    id: c.id,
    user_id: uid,
    day: c.day,
    self_ratings: c.selfRatings,
    metrics: c.metrics,
    reflection: c.reflection,
    photo_ids: c.photoIds,
    completed_at: c.completedAt,
  });
}

export function achievementOp(a: EarnedAchievement, uid: string): Op {
  return up('achievements', 'user_id,achievement_key', {
    user_id: uid,
    achievement_key: a.key,
    title: a.title,
    earned_at: a.earnedAt,
    metadata: a.metadata,
  });
}

export function reminderOps(r: Reminders, uid: string): Op[] {
  return (['daily', 'photo', 'milestone'] as const).map((type) =>
    up('reminders', 'user_id,type', { user_id: uid, type, schedule: r[type], channel: 'local', enabled: r[type].enabled }),
  );
}

/** Everything, for the first sign-in from a device that already has local progress. */
export function snapshotOps(s: PersistedState, uid: string): Op[] {
  const at = new Date().toISOString();
  return [
    ...profileOps(s, uid),
    ...(s.evaluation ? assessmentOps(s.answers, s.evaluation, uid, at) : []),
    ...(s.plan ? planOps(s.plan, uid) : []),
    ...Object.values(s.tasks).map((t) => taskOp(t, s.plan?.id ?? null, uid)),
    ...(s.plan ? [streakOp(s, uid)] : []),
    ...s.photos.map((p) => photoOp(p, uid)),
    ...Object.values(s.checkins).map((c) => checkinOp(c!, uid)),
    ...Object.values(s.achievements).map((a) => achievementOp(a, uid)),
    ...reminderOps(s.reminders, uid),
  ];
}
