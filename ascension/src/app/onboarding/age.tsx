// 18+ age gate by date of birth (not a checkbox). Under-18s are blocked
// kindly, pointed to support, and the gate stays closed on this device.
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { TextInput, View, type TextInputInstance } from 'react-native';

import { Body, Button, Card, Empty, Label, Row, Screen, Title, styles as ui } from '../../components/ui';
import { ageOn, todayISO } from '../../engine/dates';
import { useApp } from '../../store';
import { colors, space } from '../../theme';

function validDate(y: number, m: number, d: number) {
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export default function AgeGate() {
  const blocked = useApp((s) => s.ageBlocked);
  const setDob = useApp((s) => s.setDob);
  const blockAge = useApp((s) => s.blockAge);
  const [d, setD] = useState('');
  const [m, setM] = useState('');
  const [y, setY] = useState('');
  const [error, setError] = useState<string | null>(null);
  const mRef = useRef<TextInputInstance>(null);
  const yRef = useRef<TextInputInstance>(null);

  if (blocked) {
    return (
      <Screen back={false}>
        <Empty
          icon="heart"
          title="Ascension is for adults"
          body="This program is designed for people 18 and over. If you’d like to talk to someone about how you’re feeling — about your body, food or anything else — the people on the Support screen are there for you."
          action={<Button title="Support & resources" variant="secondary" icon="shield" onPress={() => router.push('/support')} />}
        />
      </Screen>
    );
  }

  const submit = () => {
    const yy = Number(y);
    const mm = Number(m);
    const dd = Number(d);
    if (!validDate(yy, mm, dd) || yy < 1900) return setError('That doesn’t look like a real date.');
    const dob = `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    const today = todayISO();
    if (dob > today) return setError('That date is in the future.');
    if (ageOn(dob, today) < 18) {
      blockAge();
      return;
    }
    setDob(dob);
    router.push('/onboarding/disclaimer');
  };

  const box = (value: string, set: (v: string) => void, placeholder: string, max: number, next?: React.RefObject<TextInputInstance | null>, ref?: React.RefObject<TextInputInstance | null>, flex = 1) => (
    <TextInput
      ref={ref}
      value={value}
      onChangeText={(t) => {
        const clean = t.replace(/\D/g, '').slice(0, max);
        set(clean);
        setError(null);
        if (clean.length === max) next?.current?.focus();
      }}
      placeholder={placeholder}
      placeholderTextColor={colors.faint}
      keyboardType="number-pad"
      maxLength={max}
      accessibilityLabel={placeholder}
      selectionColor={colors.gold}
      style={[ui.input, { flex, textAlign: 'center', fontSize: 20, letterSpacing: 2 }]}
    />
  );

  return (
    <Screen back footer={<Button title="Continue" onPress={submit} disabled={!(d && m && y.length === 4)} />}>
      <View style={{ gap: space.md, marginTop: space.lg }}>
        <Label>Step 1 of 3</Label>
        <Title>When were you born?</Title>
        <Body>Ascension is for adults 18 and over. We use your date of birth only to confirm that and to keep estimates sensible.</Body>
      </View>
      <View style={{ gap: space.sm, marginTop: space.xxl }}>
        <Row gap={space.sm}>
          {box(d, setD, 'DD', 2, mRef)}
          {box(m, setM, 'MM', 2, yRef, mRef)}
          {box(y, setY, 'YYYY', 4, undefined, yRef, 1.6)}
        </Row>
        {error ? <Body style={{ color: colors.danger, fontSize: 13 }}>{error}</Body> : null}
      </View>
      <Card style={{ marginTop: space.xxl }}>
        <Body style={{ fontSize: 13 }}>
          Stored privately on your device (and in your account if you choose to make one). Never shared, never used for ads.
        </Body>
      </Card>
    </Screen>
  );
}
