// Explicit, opt-in photo consent. On-device is the default; cloud requires
// an account; "not now" is a first-class answer. Reusable from Settings.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '../../components/Icon';
import { Body, Button, Label, Pill, Row, Screen, Small, Strong, Title, haptic } from '../../components/ui';
import { cloudAvailable } from '../../lib/supabase';
import { useApp, type PhotoMode } from '../../store';
import { colors, radius, space } from '../../theme';

const OPTIONS: { mode: PhotoMode; icon: string; title: string; body: string }[] = [
  { mode: 'local', icon: 'device', title: 'On this phone only', body: 'Photos are saved inside the app on this device and never uploaded. Deleting the app deletes them.' },
  { mode: 'cloud', icon: 'cloud', title: 'Private cloud folder', body: 'Uploaded to a locked folder only your account can open, viewed through links that expire in minutes. Survives a new phone.' },
  { mode: 'none', icon: 'eyeOff', title: 'Not now', body: 'Skip photos entirely. You can still track how you feel at each check-in, and turn photos on later.' },
];

export default function Consent() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const current = useApp((s) => s.profile?.photoMode ?? null);
  const signedIn = useApp((s) => s.auth.mode === 'cloud');
  const setConsent = useApp((s) => s.setPhotoConsent);
  const [mode, setMode] = useState<PhotoMode>(current ?? 'local');
  const fromSettings = from === 'settings';

  return (
    <Screen
      back={fromSettings}
      footer={
        <Button
          title={mode === 'none' ? 'Continue without photos' : 'I agree — turn on private photos'}
          onPress={() => {
            setConsent(mode);
            if (fromSettings) router.back();
            else router.replace('/today');
          }}
        />
      }
    >
      <View style={{ gap: space.md, marginTop: space.lg }}>
        <Label>{fromSettings ? 'Photo settings' : 'Step 3 of 3'}</Label>
        <Title>Progress photos are optional</Title>
        <Body>
          Photos are only ever for you to compare your own progress. They are never analysed, rated or scored, never public, and never used
          for ads or analytics.
        </Body>
      </View>
      <View style={{ gap: space.md, marginTop: space.xl }}>
        {OPTIONS.map((o) => {
          const disabled = o.mode === 'cloud' && (!cloudAvailable() || !signedIn);
          const on = mode === o.mode;
          return (
            <Pressable
              key={o.mode}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled }}
              disabled={disabled}
              onPress={() => {
                haptic('select');
                setMode(o.mode);
              }}
              style={[s.opt, on && s.optOn, disabled && { opacity: 0.45 }]}
            >
              <Row style={{ alignItems: 'flex-start' }}>
                <Icon name={o.icon} size={20} color={on ? colors.goldHi : colors.textDim} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Row gap={space.sm}>
                    <Strong>{o.title}</Strong>
                    {o.mode === 'local' ? <Pill>Recommended</Pill> : null}
                  </Row>
                  <Body style={{ fontSize: 14 }}>{o.body}</Body>
                  {disabled ? <Small>{cloudAvailable() ? 'Sign in to an account to use this.' : 'Not available in this build.'}</Small> : null}
                </View>
              </Row>
            </Pressable>
          );
        })}
      </View>
      <Small style={{ marginTop: space.xl }}>
        You can change this, export your photos, or delete them at any time in Settings. Changing mode doesn’t move existing photos.
      </Small>
    </Screen>
  );
}

const s = StyleSheet.create({
  opt: { padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  optOn: { borderColor: colors.gold, backgroundColor: '#18150E' },
});
