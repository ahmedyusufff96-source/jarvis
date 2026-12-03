// Restrained confetti — gold flecks, used only at real milestones.
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { colors } from '../theme';

const PALETTE = [colors.gold, colors.goldHi, colors.goldLo, colors.text];

function Fleck({ i, width, height }: { i: number; width: number; height: number }) {
  const seed = useMemo(() => {
    const r = (n: number) => {
      const x = Math.sin(i * 9301 + n * 49297) * 233280;
      return x - Math.floor(x);
    };
    return {
      x: r(1) * width,
      drift: (r(2) - 0.5) * 120,
      delay: r(3) * 500,
      dur: 1800 + r(4) * 1400,
      rot: (r(5) - 0.5) * 720,
      w: 4 + r(6) * 5,
      h: 8 + r(7) * 8,
      color: PALETTE[Math.floor(r(8) * PALETTE.length)],
    };
  }, [i, width]);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(seed.delay, withTiming(1, { duration: seed.dur, easing: Easing.out(Easing.quad) }));
  }, [seed, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.85 ? 1 : (1 - t.value) / 0.15,
    transform: [
      { translateX: seed.x + seed.drift * t.value },
      { translateY: -40 + (height + 80) * t.value },
      { rotate: `${seed.rot * t.value}deg` },
    ],
  }));
  return <Animated.View style={[s.fleck, { width: seed.w, height: seed.h, backgroundColor: seed.color }, style]} />;
}

export function Confetti({ count = 60 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: count }, (_, i) => (
        <Fleck key={i} i={i} width={width} height={height} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({ fleck: { position: 'absolute', top: 0, left: 0, borderRadius: 1.5 } });
