import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { categoryTitle } from '../content';
import type { ScheduledTask } from '../engine/types';
import { categoryGlyph, colors, fonts, radius, space } from '../theme';
import { Icon } from './Icon';
import { haptic } from './ui';

export function TaskRow({ task, done, onToggle, readOnly }: { task: ScheduledTask; done: boolean; onToggle: () => void; readOnly?: boolean }) {
  const p = useSharedValue(done ? 1 : 0);
  const pop = useSharedValue(1);
  useEffect(() => {
    p.value = withTiming(done ? 1 : 0, { duration: 260 });
  }, [done, p]);

  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], ['rgba(0,0,0,0)', colors.gold]),
    borderColor: interpolateColor(p.value, [0, 1], [colors.borderHi, colors.gold]),
    transform: [{ scale: pop.value }],
  }));
  const check = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: 0.6 + 0.4 * p.value }] }));

  return (
    <View style={[s.row, done && s.rowDone]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done, disabled: readOnly }}
        accessibilityLabel={task.title}
        hitSlop={10}
        disabled={readOnly}
        onPress={() => {
          pop.value = withSequence(withSpring(1.18, { damping: 8, stiffness: 500 }), withSpring(1));
          haptic(done ? 'light' : 'success');
          onToggle();
        }}
        style={s.hit}
      >
        <Animated.View style={[s.box, box]}>
          <Animated.View style={check}>
            <Icon name="check" size={16} color="#17130C" strokeWidth={2.6} />
          </Animated.View>
        </Animated.View>
      </Pressable>
      <Pressable
        style={{ flex: 1, gap: 4 }}
        accessibilityRole="link"
        accessibilityHint="Opens the module this action comes from"
        onPress={() => router.push(`/module/${task.module_slug}`)}
      >
        <Text style={[s.title, done && s.titleDone]} numberOfLines={2}>
          {task.title}
        </Text>
        <View style={s.meta}>
          <Icon name={categoryGlyph[task.category]} size={12} color={colors.muted} />
          <Text style={s.metaText}>{categoryTitle(task.category)}</Text>
          {task.est_minutes > 0 ? <Text style={s.metaText}>· {task.est_minutes} min</Text> : null}
          {task.cadence === 'once' ? <Text style={[s.metaText, { color: colors.gold }]}>· one-off</Text> : null}
        </View>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowDone: { backgroundColor: colors.bgRaised },
  hit: { padding: 2 },
  box: { width: 28, height: 28, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 20, color: colors.text },
  titleDone: { color: colors.muted, textDecorationLine: 'line-through', textDecorationColor: colors.faint },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
});
