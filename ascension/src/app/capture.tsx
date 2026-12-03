import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { Icon } from '../components/Icon';
import { Body, Button, Card, Chip, Field, Label, Row, Screen, Small, Title } from '../components/ui';
import { pickPhoto, storePhoto } from '../lib/photos';
import { effectiveToday, programDay } from '../store/derived';
import { useApp, type Pose } from '../store';
import { colors, radius, space } from '../theme';

const TIPS = ['Face a window for soft, even light', 'Same spot and distance every time', 'Relaxed, natural posture — no flexing needed'];

function notify(msg: string) {
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert('Ascension', msg);
}

export default function Capture() {
  const params = useLocalSearchParams<{ pose?: Pose; milestone?: string }>();
  const s = useApp();
  const addPhoto = useApp((x) => x.addPhoto);
  const [pose, setPose] = useState<Pose>(params.pose ?? 'front');
  const [uri, setUri] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const mode = s.profile?.photoMode;

  if (!mode || mode === 'none') {
    return (
      <Screen back support={false}>
        <View style={{ gap: space.md, marginTop: space.xl }}>
          <Title>Photos are off</Title>
          <Body>Turn on private photos first. You choose whether they ever leave this phone.</Body>
          <Button title="Photo settings" onPress={() => router.replace('/onboarding/consent?from=settings')} />
        </View>
      </Screen>
    );
  }

  const pick = async (src: 'camera' | 'library') => {
    try {
      const u = await pickPhoto(src);
      if (u) setUri(u);
    } catch (e) {
      notify((e as Error).message);
    }
  };

  const save = async () => {
    if (!uri) return;
    setSaving(true);
    try {
      const today = effectiveToday(s);
      const milestone = params.milestone !== undefined ? Number(params.milestone) : null;
      const stored = await storePhoto(uri, mode, s.auth.userId);
      addPhoto({ pose, takenOn: today, milestoneDay: milestone ?? (programDay(s, today) === 0 ? 0 : null), notes: notes.trim(), storage: stored.storage, path: stored.path });
      if (stored.fellBackToLocal) notify('You’re not signed in, so this photo was saved on this phone only.');
      router.back();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      back
      support={false}
      footer={
        uri ? (
          <Row gap={space.sm}>
            <Button title="Retake" variant="ghost" style={{ flex: 1 }} onPress={() => setUri(null)} />
            <Button title="Save privately" style={{ flex: 2 }} loading={saving} onPress={save} />
          </Row>
        ) : (
          <>
            {Platform.OS !== 'web' ? <Button title="Take photo" icon="camera" onPress={() => pick('camera')} /> : null}
            <Button title="Choose from library" variant={Platform.OS === 'web' ? 'primary' : 'secondary'} onPress={() => pick('library')} />
          </>
        )
      }
    >
      <View style={{ gap: space.md, marginTop: space.sm }}>
        <Label>{params.milestone !== undefined ? `Day ${params.milestone} photo` : 'Progress photo'}</Label>
        <Title>Which view?</Title>
      </View>
      <Row gap={space.sm} style={{ marginTop: space.lg }}>
        {(['front', 'side', 'face'] as Pose[]).map((p) => (
          <Chip key={p} label={p[0].toUpperCase() + p.slice(1)} selected={pose === p} onPress={() => setPose(p)} />
        ))}
      </Row>
      {uri ? (
        <View style={{ marginTop: space.xl, gap: space.lg }}>
          <Image source={{ uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg }} contentFit="cover" />
          <Field label="Note (optional)" value={notes} onChangeText={setNotes} placeholder="How you’re feeling today" maxLength={140} />
        </View>
      ) : (
        <Card style={{ marginTop: space.xl, gap: space.md }}>
          {TIPS.map((t) => (
            <Row key={t}>
              <Icon name="check" size={16} color={colors.gold} />
              <Body style={{ flex: 1, fontSize: 14 }}>{t}</Body>
            </Row>
          ))}
        </Card>
      )}
      <Row style={{ marginTop: space.xl }} gap={space.sm}>
        <Icon name="lock" size={14} color={colors.muted} />
        <Small style={{ flex: 1 }}>
          {mode === 'cloud' ? 'Uploaded to your private folder. Never public, never analysed.' : 'Saved on this phone only. Never uploaded, never analysed.'} Location data is stripped.
        </Small>
      </Row>
    </Screen>
  );
}
