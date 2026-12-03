// Enrol a TOTP authenticator (Supabase MFA).
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { Body, Button, Card, Empty, Field, Label, Screen, Small, Strong, Title } from '../components/ui';
import { confirmMfa, enrollMfa, mfaEnabled } from '../lib/account';
import { colors, space } from '../theme';

export default function Mfa() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [factor, setFactor] = useState<{ factorId: string; secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void mfaEnabled().then(setEnabled);
  }, []);

  if (enabled) {
    return (
      <Screen back>
        <Empty icon="lock" title="Two-factor is on" body="You’ll be asked for a code from your authenticator app when you sign in on a new device." />
      </Screen>
    );
  }

  return (
    <Screen
      back
      footer={
        factor ? (
          <Button
            title="Verify and turn on"
            loading={busy}
            disabled={code.length !== 6}
            onPress={async () => {
              setBusy(true);
              setError(null);
              try {
                await confirmMfa(factor.factorId, code);
                setEnabled(true);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : (
          <Button
            title="Set up authenticator"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              setError(null);
              try {
                setFactor(await enrollMfa());
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          />
        )
      }
    >
      <View style={{ gap: space.md, marginTop: space.lg }}>
        <Label>Security</Label>
        <Title>Two-factor authentication</Title>
        <Body>Add a code from an authenticator app (1Password, Google Authenticator, Authy…) to every new sign-in.</Body>
      </View>
      {factor ? (
        <View style={{ gap: space.lg, marginTop: space.xl }}>
          <Card style={{ gap: space.sm }}>
            <Strong>1. Add Ascension to your authenticator</Strong>
            <Button title="Open authenticator app" variant="secondary" onPress={() => void Linking.openURL(factor.uri)} />
            <Small>Or enter this key manually:</Small>
            <Body selectable style={{ color: colors.goldHi, letterSpacing: 1.5 }} onPress={() => void Clipboard.setStringAsync(factor.secret)}>
              {factor.secret}
            </Body>
            <Small>Tap the key to copy it.</Small>
          </Card>
          <Field label="2. Enter the 6-digit code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="123456" style={{ letterSpacing: 6, fontSize: 22, textAlign: 'center' }} />
        </View>
      ) : null}
      {error ? <Small style={{ color: colors.danger, marginTop: space.md }}>{error}</Small> : null}
    </Screen>
  );
}
