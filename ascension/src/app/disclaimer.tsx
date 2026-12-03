import { View } from 'react-native';

import { DisclaimerBody } from '../components/brand';
import { Label, Screen, Small, Title } from '../components/ui';
import { DISCLAIMER_TITLE } from '../content/copy';
import { useApp } from '../store';
import { space } from '../theme';

export default function DisclaimerView() {
  const at = useApp((s) => s.profile?.disclaimerAcceptedAt);
  return (
    <Screen back>
      <View style={{ gap: space.md, marginTop: space.sm, marginBottom: space.xl }}>
        <Label>Wellness disclaimer</Label>
        <Title>{DISCLAIMER_TITLE}</Title>
      </View>
      <DisclaimerBody />
      {at ? <Small style={{ marginTop: space.lg }}>You accepted this on {new Date(at).toLocaleDateString()}.</Small> : null}
    </Screen>
  );
}
