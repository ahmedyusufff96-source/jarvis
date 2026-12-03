import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Mark } from '../../components/brand';
import { Icon } from '../../components/Icon';
import { Body, Button, Em, Hero, Label, Row, Screen, Strong } from '../../components/ui';
import { PRINCIPLES } from '../../content/copy';
import { cloudAvailable } from '../../lib/supabase';
import { colors, space } from '../../theme';

export default function Welcome() {
  return (
    <Screen
      glow
      footer={
        <>
          <Button title="Begin" onPress={() => router.push('/onboarding/age')} />
          {cloudAvailable() ? (
            <Button title="I already have an account" variant="ghost" onPress={() => router.push('/auth?next=onboarding')} />
          ) : null}
        </>
      }
    >
      <Animated.View entering={FadeInDown.duration(700)} style={{ gap: space.lg, marginTop: space.xl }}>
        <Mark />
        <Label style={{ color: colors.gold }}>Ascension</Label>
        <Hero>
          Ninety days.{'\n'}Seven areas.{'\n'}
          <Em>One honest start.</Em>
        </Hero>
        <Body>
          A calm, private 90-day program for skin, training, eating, sleep, grooming, style and confidence — built around your
          health, never around a score.
        </Body>
      </Animated.View>
      <View style={{ gap: space.lg, marginTop: space.xxl }}>
        {PRINCIPLES.map((p, i) => (
          <Animated.View key={p.title} entering={FadeInDown.delay(250 + i * 90).duration(600)}>
            <Row style={{ alignItems: 'flex-start' }} gap={space.lg}>
              <View style={s.pIcon}>
                <Icon name={p.icon} size={18} color={colors.gold} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Strong>{p.title}</Strong>
                <Body style={{ fontSize: 14 }}>{p.body}</Body>
              </View>
            </Row>
          </Animated.View>
        ))}
      </View>
      <Body style={{ fontSize: 12, color: colors.muted, marginTop: space.xxl }}>For adults 18+. Not a medical device.</Body>
    </Screen>
  );
}

const s = StyleSheet.create({
  pIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
