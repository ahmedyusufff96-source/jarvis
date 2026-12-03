import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '../../components/Icon';
import { Body, Button, Card, Label, Row, Screen, Strong, Title } from '../../components/ui';
import { colors, space } from '../../theme';

export default function AccountChoice() {
  return (
    <Screen
      back
      footer={
        <>
          <Button title="Create an account" onPress={() => router.push('/auth?next=onboarding&mode=signup')} />
          <Button title="Continue on this device only" variant="ghost" onPress={() => router.push('/onboarding/assessment')} />
        </>
      }
    >
      <View style={{ gap: space.md, marginTop: space.lg }}>
        <Label>Optional</Label>
        <Title>Keep your progress safe?</Title>
        <Body>An account backs up your plan and check-ins and lets you use Ascension on more than one device. You can add one later in Settings.</Body>
      </View>
      <View style={{ gap: space.md, marginTop: space.xxl }}>
        {[
          ['cloud', 'Encrypted in transit, locked to your account', 'Every row is protected so only you can read it.'],
          ['device', 'Or keep everything on this phone', 'No account, nothing leaves the device. Export any time.'],
        ].map(([icon, title, body]) => (
          <Card key={title}>
            <Row style={{ alignItems: 'flex-start' }}>
              <Icon name={icon} size={20} color={colors.gold} />
              <View style={{ flex: 1, gap: 4 }}>
                <Strong>{title}</Strong>
                <Body style={{ fontSize: 14 }}>{body}</Body>
              </View>
            </Row>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
