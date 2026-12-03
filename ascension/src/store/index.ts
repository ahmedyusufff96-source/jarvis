// The single app store. Local-first: every action updates state immediately
// (works offline, instant UI) and, in cloud mode, enqueues an idempotent
// write for sync.ts to flush.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { library, ruleset } from '../content';
import { newlyEarned, triggerSummary } from '../engine/achievements';
import { generatePlan } from '../engine/ruleset';
import type { Answers, ScheduledTask } from '../engine/types';
import { achievementOp, assessmentOps, checkinOp, photoOp, planOps, profileOps, reminderOps, streakOp, taskOp } from '../lib/rows';
import { enqueue, type Op } from '../lib/sync';
import { effectiveToday, factsOf } from './derived';
import type {
  Checkin,
  PersistedState,
  Photo,
  PhotoMode,
  Profile,
  Reminders,
  SavedTargets,
  Settings,
} from './types';

export * from './types';

const uuid = () => Crypto.randomUUID();
const nowISO = () => new Date().toISOString();

export const DEFAULT_REMINDERS: Reminders = {
  daily: { enabled: true, hour: 8, minute: 30 },
  photo: { enabled: true },
  milestone: { enabled: true },
};

const initial: PersistedState = {
  schemaVersion: 1,
  profile: null,
  answers: {},
  evaluation: null,
  plan: null,
  tasks: {},
  modulesRead: [],
  photos: [],
  checkins: {},
  achievements: {},
  reminders: DEFAULT_REMINDERS,
  settings: { biometricLock: false, haptics: true, dayOffset: 0 },
  targets: null,
  deficitChecks: [],
  auth: { mode: 'local', userId: null, email: null },
  ageBlocked: false,
  celebrate: [],
};

interface Actions {
  hydrated: boolean;
  setHydrated: () => void;
  ensureProfile: () => Profile;
  setDob: (dob: string) => void;
  blockAge: () => void;
  acceptDisclaimer: () => void;
  setDisplayName: (name: string) => void;
  setAuth: (auth: PersistedState['auth']) => void;
  setAnswer: (key: string, value: string | string[] | undefined) => void;
  buildPlan: () => void;
  regeneratePlan: () => void;
  setPhotoConsent: (mode: PhotoMode) => void;
  toggleTask: (task: ScheduledTask) => 'done' | 'pending';
  markModuleRead: (slug: string) => void;
  addPhoto: (p: Omit<Photo, 'id' | 'createdAt'>) => Photo;
  removePhoto: (id: string) => void;
  saveCheckin: (c: Omit<Checkin, 'id' | 'completedAt'>) => Checkin;
  setReminders: (r: Reminders) => void;
  setSettings: (s: Partial<Settings>) => void;
  saveTargets: (t: Omit<SavedTargets, 'savedAt'> | null) => void;
  saveDeficitCheck: (answers: Record<string, boolean>) => void;
  evaluateAchievements: () => string[];
  consumeCelebration: () => string | null;
  hydrateFromCloud: (partial: Partial<PersistedState>) => void;
  resetAll: () => void;
}

export type AppState = PersistedState & Actions;

/** Rows for Supabase, keyed exactly like supabase/migrations/0001_init.sql. */
function cloud(s: PersistedState, make: (uid: string) => Op[]) {
  const uid = s.auth.mode === 'cloud' ? s.auth.userId : null;
  if (!uid) return;
  for (const op of make(uid)) void enqueue(op);
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...initial,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),

      ensureProfile: () => {
        const existing = get().profile;
        if (existing) return existing;
        const profile: Profile = {
          id: uuid(),
          displayName: '',
          dob: null,
          ageVerifiedAt: null,
          disclaimerAcceptedAt: null,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
          startDate: null,
          photoConsentAt: null,
          photoMode: null,
          createdAt: nowISO(),
        };
        set({ profile });
        return profile;
      },

      setDob: (dob) => {
        const p = get().ensureProfile();
        set({ profile: { ...p, dob, ageVerifiedAt: nowISO() } });
      },

      blockAge: () => set({ ageBlocked: true, profile: null }),

      acceptDisclaimer: () => {
        const p = get().ensureProfile();
        set({ profile: { ...p, disclaimerAcceptedAt: nowISO() } });
      },

      setDisplayName: (displayName) => {
        const p = get().ensureProfile();
        set({ profile: { ...p, displayName } });
        cloud(get(), (uid) => profileOps(get(), uid));
      },

      setAuth: (auth) => {
        set({ auth });
        cloud(get(), (uid) => profileOps(get(), uid));
      },

      setAnswer: (key, value) => {
        const answers = { ...get().answers };
        if (value === undefined || (Array.isArray(value) && !value.length)) delete answers[key];
        else answers[key] = value;
        set({ answers });
      },

      buildPlan: () => {
        const s = get();
        const { plan, evaluation } = generatePlan(ruleset, library, s.answers, { id: uuid() });
        const p = s.ensureProfile();
        const startDate = p.startDate ?? effectiveToday(s);
        set({ plan, evaluation, profile: { ...p, startDate } });
        const st = get();
        cloud(st, (uid) => [...profileOps(st, uid), ...assessmentOps(st.answers, evaluation, uid, nowISO()), ...planOps(plan, uid)]);
      },

      regeneratePlan: () => {
        // Re-score with the current ruleset/content; keeps Day 0 and history.
        const old = get().plan;
        get().buildPlan();
        if (old) cloud(get(), (uid) => planOps({ ...old, status: 'archived' }, uid).slice(0, 1));
      },

      setPhotoConsent: (mode) => {
        const p = get().ensureProfile();
        set({ profile: { ...p, photoMode: mode, photoConsentAt: mode === 'none' ? null : nowISO() } });
        cloud(get(), (uid) => profileOps(get(), uid));
      },

      toggleTask: (task) => {
        const s = get();
        const prev = s.tasks[task.id];
        const next = prev?.status === 'done' ? 'pending' : 'done';
        const row = {
          id: task.id,
          date: task.date,
          task_key: task.task_key,
          module_slug: task.module_slug,
          category: task.category,
          status: next,
          completed_at: next === 'done' ? nowISO() : undefined,
        } as const;
        set({ tasks: { ...s.tasks, [task.id]: row } });
        const st = get();
        cloud(st, (uid) => [taskOp(row, st.plan?.id ?? null, uid), streakOp(st, uid)]);
        get().evaluateAchievements();
        return next;
      },

      markModuleRead: (slug) => {
        const s = get();
        if (s.modulesRead.includes(slug)) return;
        set({ modulesRead: [...s.modulesRead, slug] });
        get().evaluateAchievements();
      },

      addPhoto: (input) => {
        const photo: Photo = { ...input, id: uuid(), createdAt: nowISO() };
        set({ photos: [...get().photos, photo] });
        cloud(get(), (uid) => [photoOp(photo, uid)]);
        get().evaluateAchievements();
        return photo;
      },

      removePhoto: (id) => {
        set({ photos: get().photos.filter((p) => p.id !== id) });
        cloud(get(), () => [{ kind: 'delete', table: 'progress_photos', match: { id } }]);
      },

      saveCheckin: (input) => {
        const existing = get().checkins[input.day];
        const c: Checkin = { ...input, id: existing?.id ?? uuid(), completedAt: nowISO() };
        set({ checkins: { ...get().checkins, [c.day]: c } });
        cloud(get(), (uid) => [checkinOp(c, uid)]);
        get().evaluateAchievements();
        return c;
      },

      setReminders: (reminders) => {
        set({ reminders });
        cloud(get(), (uid) => reminderOps(reminders, uid));
      },

      setSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),

      saveTargets: (t) => set({ targets: t ? { ...t, savedAt: nowISO() } : null }),

      saveDeficitCheck: (answers) =>
        set({ deficitChecks: [...get().deficitChecks, { date: effectiveToday(get()), answers }].slice(-26) }),

      evaluateAchievements: () => {
        const s = get();
        if (!s.plan) return [];
        const facts = factsOf(s);
        const earned = newlyEarned(facts, new Set(Object.keys(s.achievements)));
        if (!earned.length) return [];
        const at = nowISO();
        const next = { ...s.achievements };
        for (const a of earned) {
          next[a.key] = { key: a.key, title: a.title, earnedAt: at, metadata: { trigger: triggerSummary(a.criteria, facts) } };
        }
        set({ achievements: next, celebrate: [...s.celebrate, ...earned.map((a) => a.key)] });
        cloud(get(), (uid) => earned.map((a) => achievementOp(next[a.key], uid)));
        return earned.map((a) => a.key);
      },

      consumeCelebration: () => {
        const [head, ...rest] = get().celebrate;
        if (!head) return null;
        set({ celebrate: rest });
        return head;
      },

      hydrateFromCloud: (partial) => set(partial),

      resetAll: () => set({ ...initial }),
    }),
    {
      name: 'ascension.state.v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => {
        const { hydrated: _h, ...rest } = s;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as unknown as PersistedState;
      },
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    },
  ),
);

export const answersOf = (s: PersistedState): Answers => s.answers;
