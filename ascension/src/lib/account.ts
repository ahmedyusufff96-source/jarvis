// Auth (email, Apple, Google, TOTP MFA), data export, and delete-my-account.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AppleAuthentication from 'expo-apple-authentication';
import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { library, ruleset } from '../content';
import { useApp, type PersistedState } from '../store';
import { cancelAll } from './notifications';
import { deletePhotoFile, photoBase64, purgeLocalPhotos } from './photos';
import { snapshotOps } from './rows';
import { supabase } from './supabase';
import { clearQueue, enqueue, flush, setSyncEnabled } from './sync';
import { pullFromCloud } from './pull';

WebBrowser.maybeCompleteAuthSession();

function need() {
  if (!supabase) throw new Error('Cloud sync isn’t configured in this build. Your data stays on this device.');
  return supabase;
}

async function afterSignIn(userId: string, email: string | null) {
  const s = useApp.getState();
  s.setAuth({ mode: 'cloud', userId, email });
  setSyncEnabled(true);
  // First device with progress pushes it; a fresh device pulls.
  if (s.plan) {
    for (const op of snapshotOps(useApp.getState(), userId)) await enqueue(op);
    await flush();
  } else {
    await pullFromCloud(userId);
  }
}

export async function signUpEmail(email: string, password: string) {
  const sb = need();
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) throw error;
  if (data.session?.user) await afterSignIn(data.session.user.id, email);
  return { needsConfirmation: !data.session };
}

export async function signInEmail(email: string, password: string) {
  const sb = need();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return finishSignIn(data.user.id, data.user.email ?? email);
}

/** Returns 'mfa' when a TOTP code is still required before sync starts. */
async function finishSignIn(userId: string, email: string | null): Promise<'ok' | 'mfa'> {
  const sb = need();
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') return 'mfa';
  await afterSignIn(userId, email);
  return 'ok';
}

export async function verifyMfaLogin(code: string) {
  const sb = need();
  const { data: factors } = await sb.auth.mfa.listFactors();
  const totp = factors?.totp?.find((f) => f.status === 'verified');
  if (!totp) throw new Error('No authenticator found on this account.');
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: totp.id, code });
  if (error) throw error;
  const { data } = await sb.auth.getUser();
  if (data.user) await afterSignIn(data.user.id, data.user.email ?? null);
}

export async function signInApple() {
  const sb = need();
  const cred = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
  });
  if (!cred.identityToken) throw new Error('Apple didn’t return a sign-in token.');
  const { data, error } = await sb.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken });
  if (error) throw error;
  return finishSignIn(data.user.id, data.user.email ?? null);
}

export async function signInGoogle() {
  const sb = need();
  const redirectTo = Linking.createURL('auth-callback');
  const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
  if (error) throw error;
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== 'success') return 'cancelled' as const;
  const code = new URL(res.url).searchParams.get('code');
  if (!code) throw new Error('Google sign-in didn’t complete.');
  const { data: sess, error: e2 } = await sb.auth.exchangeCodeForSession(code);
  if (e2) throw e2;
  return finishSignIn(sess.user.id, sess.user.email ?? null);
}

export const appleAvailable = () => (Platform.OS === 'ios' ? AppleAuthentication.isAvailableAsync() : Promise.resolve(false));

export async function enrollMfa() {
  const sb = need();
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Ascension' });
  if (error) throw error;
  return { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri };
}

export async function confirmMfa(factorId: string, code: string) {
  const sb = need();
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
}

export async function mfaEnabled(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.mfa.listFactors();
  return !!data?.totp?.some((f) => f.status === 'verified');
}

export async function signOut() {
  await flush();
  await supabase?.auth.signOut();
  setSyncEnabled(false);
  useApp.getState().setAuth({ mode: 'local', userId: null, email: null });
}

// ---------- Export (GDPR access/portability) ----------

export async function buildExport() {
  const s = useApp.getState();
  const state: Partial<PersistedState> = {
    profile: s.profile,
    answers: s.answers,
    evaluation: s.evaluation,
    plan: s.plan,
    tasks: s.tasks,
    modulesRead: s.modulesRead,
    checkins: s.checkins,
    achievements: s.achievements,
    reminders: s.reminders,
    targets: s.targets,
    deficitChecks: s.deficitChecks,
  };
  const photos = [];
  for (const p of s.photos) {
    photos.push({ ...p, path: p.storage === 'cloud' ? p.path : '(device file)', jpeg_base64: await photoBase64(p) });
  }
  return {
    format: 'ascension-export',
    format_version: 1,
    exported_at: new Date().toISOString(),
    ruleset_version: ruleset.ruleset_version,
    content_version: library.content_version,
    account: { mode: s.auth.mode, email: s.auth.email },
    data: state,
    photos,
  };
}

export async function shareExport() {
  const payload = JSON.stringify(await buildExport(), null, 2);
  const name = `ascension-export-${new Date().toISOString().slice(0, 10)}.json`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.write(payload);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Export your Ascension data' });
}

// ---------- Delete (GDPR erasure) ----------

export async function deleteEverything() {
  const s = useApp.getState();
  if (s.auth.mode === 'cloud' && supabase) {
    // Server-side: cascades every row and purges the user's storage folder.
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) throw new Error(`Couldn’t delete your cloud account: ${error.message}. Nothing has been removed.`);
    await supabase.auth.signOut();
  }
  for (const p of s.photos) if (p.storage === 'local') await deletePhotoFile(p);
  purgeLocalPhotos();
  await cancelAll();
  setSyncEnabled(false);
  await clearQueue();
  useApp.getState().resetAll();
  await AsyncStorage.clear();
}
