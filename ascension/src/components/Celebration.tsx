// Shows newly earned Ascension Record entries one at a time. Confetti only
// for the big ones (milestones, phases, week-plus streaks).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { ACHIEVEMENTS } from '../engine/achievements';
import { useApp } from '../store';
import { colors, radius, space } from '../theme';
import { Confetti } from './Confetti';
import { Icon } from './Icon';
import { Body, Button, Label, Title, haptic } from './ui';

const BIG = new Set(['day-zero', 'first-week', 'month-strong', 'day-30', 'day-60', 'ascended', 'foundation-done', 'refine-reached', 'peak-reached', 'comeback', 'all-seven']);

export function Celebration() {
  const queued = useApp((s) => s.celebrate.length);
  const consume = useApp((s) => s.consumeCelebration);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    if (!current && queued > 0) {
      const t = setTimeout(() => {
        const k = consume();
        if (k) {
          setCurrent(k);
          haptic('success');
        }
      }, 450);
      return () => clearTimeout(t);
    }
  }, [current, queued, consume]);

  const def = ACHIEVEMENTS.find((a) => a.key === current);
  const earned = useApp((s) => (current ? s.achievements[current] : undefined));
  if (!def) return null;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => setCurrent(null)} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(250)} style={s.backdrop}>
        {BIG.has(def.key) ? <Confetti /> : null}
        <Animated.View entering={ZoomIn.springify().damping(16)} style={s.card}>
          <View style={s.medal}>
            <Icon name={def.icon} size={34} color={colors.goldHi} strokeWidth={1.4} />
          </View>
          <Label style={{ color: colors.gold }}>Added to your Ascension Record</Label>
          <Title style={{ textAlign: 'center' }}>{def.title}</Title>
          <Body style={{ textAlign: 'center' }}>{def.description}</Body>
          {earned ? <Body style={{ textAlign: 'center', color: colors.muted, fontSize: 13 }}>{earned.metadata.trigger}</Body> : null}
          <View style={{ alignSelf: 'stretch', gap: space.sm, marginTop: space.md }}>
            <Button title="Lovely" onPress={() => setCurrent(null)} />
            <Button
              title="See your Record"
              variant="ghost"
              onPress={() => {
                setCurrent(null);
                router.push('/record');
              }}
            />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(5,5,6,0.82)', alignItems: 'center', justifyContent: 'center', padding: space.xl },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    gap: space.md,
    padding: space.xl,
    paddingTop: space.xxl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.goldLine,
  },
  medal: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 1,
    borderColor: colors.goldLine,
    backgroundColor: colors.goldWash,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
});
