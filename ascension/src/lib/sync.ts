// Offline-first sync. Every local mutation is applied to the store first
// (optimistic), then queued here as an idempotent upsert/delete keyed on a
// natural unique key. The queue persists across restarts and flushes when
// signed in. Local mode never enqueues anything.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export type Op =
  | { kind: 'upsert'; table: string; row: Record<string, unknown>; onConflict: string }
  | { kind: 'delete'; table: string; match: Record<string, unknown> };

const KEY = 'ascension.outbox.v1';
let queue: Op[] | null = null;
let flushing = false;
let enabled = false;

async function load(): Promise<Op[]> {
  if (queue) return queue;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    queue = raw ? (JSON.parse(raw) as Op[]) : [];
  } catch {
    queue = [];
  }
  return queue;
}

async function save() {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(queue ?? []));
  } catch {
    // Storage full or unavailable: the in-memory queue still flushes this session.
  }
}

export function setSyncEnabled(on: boolean) {
  enabled = on && supabase !== null;
  if (enabled) void flush();
}

export async function enqueue(op: Op) {
  if (!enabled) return;
  const q = await load();
  // Coalesce: a newer upsert for the same row replaces an older pending one.
  if (op.kind === 'upsert') {
    const keys = op.onConflict.split(',');
    const same = (o: Op) =>
      o.kind === 'upsert' && o.table === op.table && keys.every((k) => o.row[k] === op.row[k]);
    const i = q.findIndex(same);
    if (i >= 0) q.splice(i, 1);
  }
  q.push(op);
  await save();
  void flush();
}

export async function pendingCount() {
  return (await load()).length;
}

export async function flush(): Promise<{ ok: boolean; remaining: number }> {
  const q = await load();
  if (!enabled || !supabase || flushing) return { ok: false, remaining: q.length };
  flushing = true;
  try {
    while (q.length) {
      const op = q[0];
      const res =
        op.kind === 'upsert'
          ? await supabase.from(op.table).upsert(op.row, { onConflict: op.onConflict })
          : await supabase.from(op.table).delete().match(op.match);
      if (res.error) {
        // Permission/validation errors won't fix themselves: drop and move on.
        // Network errors (no status) stay queued for the next flush.
        const status = (res as { status?: number }).status ?? 0;
        if (status >= 400 && status < 500) {
          console.warn('[sync] dropping op', op.table, res.error.message);
          q.shift();
          await save();
          continue;
        }
        return { ok: false, remaining: q.length };
      }
      q.shift();
      await save();
    }
    return { ok: true, remaining: 0 };
  } finally {
    flushing = false;
  }
}

export async function clearQueue() {
  queue = [];
  await save();
}
