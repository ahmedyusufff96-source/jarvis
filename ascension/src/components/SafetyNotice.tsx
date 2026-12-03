import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { safetyMessage } from '../engine/safety';
import { colors, space } from '../theme';
import { Icon } from './Icon';
import { Body, Button, Card, Row, Strong } from './ui';

/** Shown instead of any content when free text touches an excluded topic. */
export function SafetyNotice() {
  return (
    <Animated.View entering={FadeIn.duration(250)}>
      <Card accent style={{ gap: space.md }}>
        <Row>
          <Icon name="shield" size={20} color={colors.gold} />
          <Strong style={{ flex: 1 }}>{safetyMessage.title}</Strong>
        </Row>
        <Body style={{ fontSize: 14 }}>{safetyMessage.body}</Body>
        <View>
          <Button title="Support & resources" variant="secondary" icon="heart" onPress={() => router.push('/support')} />
        </View>
      </Card>
    </Animated.View>
  );
}
