import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DisclaimerBody } from '../../components/brand';
import { Button, Choice, Label, Screen, Title } from '../../components/ui';
import { DISCLAIMER_TITLE } from '../../content/copy';
import { cloudAvailable } from '../../lib/supabase';
import { useApp } from '../../store';
import { space } from '../../theme';

export default function Disclaimer() {
  const accept = useApp((s) => s.acceptDisclaimer);
  const signedIn = useApp((s) => s.auth.mode === 'cloud');
  const [ok, setOk] = useState(false);
  return (
    <Screen
      back
      footer={
        <Button
          title="Continue"
          disabled={!ok}
          onPress={() => {
            accept();
            router.push(cloudAvailable() && !signedIn ? '/onboarding/account' : '/onboarding/assessment');
          }}
        />
      }
    >
      <View style={{ gap: space.md, marginTop: space.lg, marginBottom: space.xl }}>
        <Label>Step 2 of 3</Label>
        <Title>{DISCLAIMER_TITLE}</Title>
      </View>
      <DisclaimerBody />
      <View style={{ marginTop: space.xl }}>
        <Choice multi label="I understand Ascension is not medical advice" selected={ok} onPress={() => setOk(!ok)} />
      </View>
    </Screen>
  );
}
