import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { Icon } from '../../components/Icon';
import { Body, Card, Chip, Divider, Field, Label, ListItem, Row, Screen, Section, Small, Title, Toggle } from '../../components/ui';
import { library, ruleset } from '../../content';
import { addDays, formatShort } from '../../engine/dates';
import { deleteEverything, shareExport, signOut } from '../../lib/account';
import { authenticate, biometricAvailable } from '../../lib/biometric';
import { ensurePermission } from '../../lib/notifications';
import { cloudAvailable } from '../../lib/supabase';
import { pendingCount } from '../../lib/sync';
import { useApp } from '../../store';
import { colors, space } from '../../theme';

const confirm = (title: string, body: string, ok: string, destructive = false) =>
  new Promise<boolean>((resolve) => {
    if (Platform.OS === 'web') return resolve(window.confirm(`${title}\n\n${body}`));
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });

const say = (msg: string) => (Platform.OS === 'web' ? window.alert(msg) : Alert.alert('Ascension', msg));

const pad = (n: number) => String(n).padStart(2, '0');

export default function You() {
  const s = useApp();
  const setReminders = useApp((x) => x.setReminders);
  const setSettings = useApp((x) => x.setSettings);
  const setDisplayName = useApp((x) => x.setDisplayName);
  const [name, setName] = useState(s.profile?.displayName ?? '');
  const [bio, setBio] = useState({ ok: false, label: 'Biometric lock' });
  const [pending, setPending] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void biometricAvailable().then(setBio);
    void pendingCount().then(setPending);
  }, []);

  const r = s.reminders;
  const shiftTime = (mins: number) => {
    const total = (r.daily.hour * 60 + r.daily.minute + mins + 1440) % 1440;
    setReminders({ ...r, daily: { ...r.daily, hour: Math.floor(total / 60), minute: total % 60 } });
  };

  const onDelete = async () => {
    const ok = await confirm(
      'Delete everything?',
      s.auth.mode === 'cloud'
        ? 'This permanently deletes your account, every check-in, every task and all photos — on this device and in the cloud. It can’t be undone. Consider exporting first.'
        : 'This permanently deletes your plan, check-ins and photos from this device. It can’t be undone. Consider exporting first.',
      'Delete everything',
      true,
    );
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteEverything();
      router.replace('/');
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen header={<Label>You</Label>}>
      <Title style={{ marginTop: space.sm }}>Settings</Title>

      <Section label="Profile">
        <Field
          label="What should we call you?"
          value={name}
          onChangeText={setName}
          onBlur={() => setDisplayName(name.trim())}
          onSubmitEditing={() => setDisplayName(name.trim())}
          placeholder="First name (optional)"
          maxLength={30}
          returnKeyType="done"
        />
        {s.profile?.startDate ? (
          <Small>
            Day 0 was {formatShort(s.profile.startDate)} · program ends {formatShort(addDays(s.profile.startDate, 90))}
          </Small>
        ) : null}
      </Section>

      <Section label="Account">
        <Card style={{ padding: 0 }}>
          {s.auth.mode === 'cloud' ? (
            <>
              <ListItem icon="cloud" title={s.auth.email ?? 'Signed in'} subtitle={pending ? `${pending} change${pending === 1 ? '' : 's'} waiting to sync` : 'Synced'} />
              <Divider />
              <ListItem icon="lock" title="Two-factor authentication" subtitle="Authenticator app codes" onPress={() => router.push('/mfa')} />
              <Divider />
              <ListItem
                icon="logout"
                title="Sign out"
                subtitle="Your data stays on this device"
                onPress={async () => {
                  await signOut();
                }}
              />
            </>
          ) : (
            <ListItem
              icon="device"
              title="On this device only"
              subtitle={cloudAvailable() ? 'Create an account to back up and sync' : 'Nothing leaves your phone'}
              onPress={cloudAvailable() ? () => router.push('/auth?mode=signup') : undefined}
            />
          )}
        </Card>
      </Section>

      <Section label="Reminders">
        <Card style={{ padding: 0 }}>
          <ListItem
            icon="bell"
            title="Daily checklist"
            subtitle={r.daily.enabled ? `Every day at ${pad(r.daily.hour)}:${pad(r.daily.minute)}` : 'Off'}
            right={
              <Toggle
                label="Daily reminder"
                value={r.daily.enabled}
                onChange={async (v) => {
                  if (v && Platform.OS !== 'web' && !(await ensurePermission())) return say('Notifications are off for Ascension in your phone’s Settings.');
                  setReminders({ ...r, daily: { ...r.daily, enabled: v } });
                }}
              />
            }
          />
          {r.daily.enabled ? (
            <Row gap={space.sm} style={{ paddingHorizontal: space.lg, paddingBottom: space.md, flexWrap: 'wrap' }}>
              <Chip label="−1 hr" onPress={() => shiftTime(-60)} />
              <Chip label="−15 min" onPress={() => shiftTime(-15)} />
              <Chip label="+15 min" onPress={() => shiftTime(15)} />
              <Chip label="+1 hr" onPress={() => shiftTime(60)} />
            </Row>
          ) : null}
          <Divider />
          <ListItem icon="camera" title="Photo days" subtitle="Every two weeks, gently" right={<Toggle label="Photo day reminders" value={r.photo.enabled} onChange={(v) => setReminders({ ...r, photo: { enabled: v } })} />} />
          <Divider />
          <ListItem icon="flag" title="Milestone check-ins" subtitle="Day 30, 60 and 90" right={<Toggle label="Milestone reminders" value={r.milestone.enabled} onChange={(v) => setReminders({ ...r, milestone: { enabled: v } })} />} />
        </Card>
        {Platform.OS === 'web' ? <Small>Reminders work in the iOS and Android apps.</Small> : null}
      </Section>

      <Section label="Privacy">
        <Card style={{ padding: 0 }}>
          <ListItem
            icon="camera"
            title="Progress photos"
            subtitle={s.profile?.photoMode === 'cloud' ? 'Private cloud folder' : s.profile?.photoMode === 'local' ? 'On this phone only' : 'Off'}
            onPress={() => router.push('/onboarding/consent?from=settings')}
          />
          <Divider />
          <ListItem
            icon="lock"
            title={`${bio.label} for Progress`}
            subtitle={bio.ok ? 'Required to open photos and check-ins' : Platform.OS === 'web' ? 'Available in the mobile app' : 'Set up a passcode or biometrics on your phone first'}
            right={
              <Toggle
                label="Biometric lock"
                value={s.settings.biometricLock}
                onChange={async (v) => {
                  if (v && !bio.ok) return say(Platform.OS === 'web' ? 'Biometric lock is available in the mobile app.' : 'Set up Face ID, a fingerprint or a passcode on this device first.');
                  if (v && !(await authenticate('Confirm to turn on the lock'))) return;
                  setSettings({ biometricLock: v });
                }}
              />
            }
          />
          <Divider />
          <ListItem icon="sliders" title="Haptics" right={<Toggle label="Haptics" value={s.settings.haptics} onChange={(v) => setSettings({ haptics: v })} />} />
        </Card>
      </Section>

      <Section label="Plan">
        <Card style={{ padding: 0 }}>
          <ListItem icon="target" title="Nutrition targets" subtitle="Safe-range calories and protein" onPress={() => router.push('/targets')} />
          <Divider />
          <ListItem
            icon="refresh"
            title="Retake the assessment"
            subtitle="Rebuilds your plan; keeps Day 0 and your history"
            onPress={async () => {
              if (await confirm('Retake the assessment?', 'Your plan will be rebuilt from your new answers. Your history, check-ins and photos are kept.', 'Retake')) {
                router.push('/onboarding/assessment?mode=retake');
              }
            }}
          />
        </Card>
      </Section>

      <Section label="Help">
        <Card style={{ padding: 0 }}>
          <ListItem icon="shield" title="Support & resources" subtitle="Crisis and body-image support" onPress={() => router.push('/support')} />
          <Divider />
          <ListItem icon="info" title="Wellness disclaimer" subtitle="Not a medical device; not medical advice" onPress={() => router.push('/disclaimer')} />
        </Card>
      </Section>

      <Section label="Your data">
        <Card style={{ padding: 0 }}>
          <ListItem
            icon="download"
            title="Export my data"
            subtitle="Everything, including photos, as one JSON file"
            right={busy === 'export' ? <Small>Preparing…</Small> : undefined}
            onPress={async () => {
              setBusy('export');
              try {
                await shareExport();
              } catch (e) {
                say((e as Error).message);
              } finally {
                setBusy(null);
              }
            }}
          />
          <Divider />
          <ListItem icon="trash" title="Delete my account & data" subtitle="Permanent. Removes everything, everywhere." danger onPress={onDelete} right={busy === 'delete' ? <Small>Deleting…</Small> : undefined} />
        </Card>
      </Section>

      {__DEV__ || process.env.EXPO_PUBLIC_DEMO_TOOLS === '1' ? (
        <Section label="Developer">
          <Card style={{ gap: space.md }}>
            <Body style={{ fontSize: 14 }}>Simulate days passing (offset {s.settings.dayOffset >= 0 ? '+' : ''}{s.settings.dayOffset}).</Body>
            <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
              <Chip label="−1 day" onPress={() => setSettings({ dayOffset: s.settings.dayOffset - 1 })} />
              <Chip label="+1 day" onPress={() => setSettings({ dayOffset: s.settings.dayOffset + 1 })} />
              <Chip label="+7 days" onPress={() => setSettings({ dayOffset: s.settings.dayOffset + 7 })} />
              <Chip label="Reset" onPress={() => setSettings({ dayOffset: 0 })} />
            </Row>
          </Card>
        </Section>
      ) : null}

      <View style={{ alignItems: 'center', gap: 4, marginTop: space.xxl }}>
        <Icon name="mountain" size={18} color={colors.faint} />
        <Small>Ascension · ruleset {ruleset.ruleset_version} · content {library.content_version}</Small>
        <Small>For adults 18+. General wellness, not medical advice.</Small>
      </View>
    </Screen>
  );
}
