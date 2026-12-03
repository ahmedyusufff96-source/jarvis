import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { Body, Button, Chip, Field, Label, Row, Screen, Small, Title } from '../components/ui';
import { appleAvailable, signInApple, signInEmail, signInGoogle, signUpEmail, verifyMfaLogin } from '../lib/account';
import { cloudAvailable } from '../lib/supabase';
import { colors, space } from '../theme';

export default function Auth() {
  const params = useLocalSearchParams<{ next?: string; mode?: string }>();
  const [mode, setMode] = useState<'signin' | 'signup'>(params.mode === 'signup' ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [apple, setApple] = useState(false);

  useEffect(() => {
    void appleAvailable().then(setApple);
  }, []);

  const done = () => {
    if (params.next === 'onboarding') router.replace('/');
    else router.back();
  };

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fn();
      if (res === 'mfa') setNeedsMfa(true);
      else if (res === 'cancelled') return;
      else if (res && typeof res === 'object' && 'needsConfirmation' in res && res.needsConfirmation) {
        setInfo('Check your email to confirm your account, then sign in.');
        setMode('signin');
      } else done();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!cloudAvailable()) {
    return (
      <Screen back>
        <View style={{ gap: space.md, marginTop: space.lg }}>
          <Title>Accounts aren’t set up in this build</Title>
          <Body>Everything works on this device. Add Supabase keys to enable accounts and sync (see the README).</Body>
        </View>
      </Screen>
    );
  }

  if (needsMfa) {
    return (
      <Screen back footer={<Button title="Verify" loading={busy} disabled={code.length !== 6} onPress={() => run(() => verifyMfaLogin(code))} />}>
        <View style={{ gap: space.md, marginTop: space.lg }}>
          <Label>Two-factor</Label>
          <Title>Enter your code</Title>
          <Body>Open your authenticator app and enter the 6-digit code for Ascension.</Body>
          <Field value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="123456" autoFocus style={{ letterSpacing: 6, fontSize: 22, textAlign: 'center' }} />
          {error ? <Small style={{ color: colors.danger }}>{error}</Small> : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      back
      footer={
        <>
          <Button
            title={mode === 'signup' ? 'Create account' : 'Sign in'}
            loading={busy}
            disabled={!email.includes('@') || password.length < 8}
            onPress={() => run(() => (mode === 'signup' ? signUpEmail(email.trim(), password) : signInEmail(email.trim(), password)))}
          />
          {apple ? <Button title="Continue with Apple" variant="secondary" onPress={() => run(signInApple)} /> : null}
          {Platform.OS !== 'web' ? <Button title="Continue with Google" variant="secondary" onPress={() => run(signInGoogle)} /> : null}
        </>
      }
    >
      <View style={{ gap: space.md, marginTop: space.lg }}>
        <Label>Account</Label>
        <Title>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</Title>
        <Body>Back up your plan and check-ins, and pick up on any device. Your data is locked to your account.</Body>
      </View>
      <Row gap={space.sm} style={{ marginTop: space.xl }}>
        <Chip label="Sign in" selected={mode === 'signin'} onPress={() => setMode('signin')} />
        <Chip label="Create account" selected={mode === 'signup'} onPress={() => setMode('signup')} />
      </Row>
      <View style={{ gap: space.lg, marginTop: space.xl }}>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          placeholder="At least 8 characters"
        />
        {error ? <Small style={{ color: colors.danger }}>{error}</Small> : null}
        {info ? <Small style={{ color: colors.gold }}>{info}</Small> : null}
      </View>
    </Screen>
  );
}
