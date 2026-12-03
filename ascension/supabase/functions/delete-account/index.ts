// delete-account — permanently removes the caller's account and everything
// it owns. Runs server-side with the service role key, which never ships in
// the app.
//
//   1. Verify the caller from their own JWT (no user id is taken from the body).
//   2. Empty their folder in the private progress-photos bucket.
//   3. Delete the auth user; every table cascades from auth.users.
//
// Deploy: supabase functions deploy delete-account
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'progress-photos';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });

  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!jwt) return reply(401, { error: 'Not signed in' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: who, error: whoErr } = await admin.auth.getUser(jwt);
  if (whoErr || !who.user) return reply(401, { error: 'Session expired — sign in again' });
  const uid = who.user.id;

  // Storage first: if this fails the account still exists and the user can retry.
  for (;;) {
    const { data: files, error } = await admin.storage.from(BUCKET).list(uid, { limit: 1000 });
    if (error) return reply(500, { error: 'Could not remove photos; nothing was deleted. Try again.' });
    if (!files?.length) break;
    const { error: rmErr } = await admin.storage.from(BUCKET).remove(files.map((f) => `${uid}/${f.name}`));
    if (rmErr) return reply(500, { error: 'Could not remove photos; try again.' });
  }

  const { error: delErr } = await admin.auth.admin.deleteUser(uid);
  if (delErr) return reply(500, { error: 'Photos removed, but the account could not be deleted. Try again.' });

  return reply(200, { deleted: true });
});
