// Before/after comparison: two stacked images, the "after" clipped by a
// draggable divider. Gesture-driven (RNGH Pan) + Reanimated, so it stays on
// the UI thread at 60fps.

import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, fonts, radius } from '../theme';
import { Icon } from './Icon';

export function CompareSlider({
  before,
  after,
  beforeLabel,
  afterLabel,
  aspect = 3 / 4,
}: {
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
  aspect?: number;
}) {
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0.5); // divider position as a fraction
  const start = useSharedValue(0.5);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      if (width > 0) {
        start.value = Math.min(1, Math.max(0, e.x / width));
        x.value = withSpring(start.value, { damping: 30, stiffness: 400 });
      }
    })
    .onUpdate((e) => {
      if (width > 0) x.value = Math.min(1, Math.max(0, start.value + e.translationX / width));
    });

  const clip = useAnimatedStyle(() => ({ width: x.value * width }));
  const handle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * width - 22 }] }));
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * width - 1 }] }));
  const height = width / aspect;

  return (
    <GestureDetector gesture={pan}>
      <View
        onLayout={onLayout}
        style={[s.wrap, { height: height || 300 }]}
        accessible
        accessibilityLabel={`Before and after comparison: ${beforeLabel} and ${afterLabel}. Drag to compare.`}
        accessibilityRole="adjustable"
      >
        {width > 0 ? (
          <>
            <Image source={{ uri: after }} style={[s.img, { width, height }]} contentFit="cover" />
            <Animated.View style={[s.clip, { height }, clip]}>
              <Image source={{ uri: before }} style={[s.img, { width, height }]} contentFit="cover" />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[s.line, { height }, line]} />
            <Animated.View pointerEvents="none" style={[s.handle, { top: height / 2 - 22 }, handle]}>
              <Icon name="chevronLeft" size={14} color="#17130C" strokeWidth={2.4} />
              <Icon name="chevronRight" size={14} color="#17130C" strokeWidth={2.4} />
            </Animated.View>
            <View pointerEvents="none" style={[s.tag, { left: 12 }]}>
              <Text style={s.tagText}>{beforeLabel}</Text>
            </View>
            <View pointerEvents="none" style={[s.tag, { right: 12 }]}>
              <Text style={s.tagText}>{afterLabel}</Text>
            </View>
          </>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const s = StyleSheet.create({
  wrap: { width: '100%', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  img: { position: 'absolute', top: 0, left: 0 },
  clip: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
  line: { position: 'absolute', top: 0, left: 0, width: 2, backgroundColor: colors.goldHi },
  handle: {
    position: 'absolute',
    left: 0,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.goldHi,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  tag: {
    position: 'absolute',
    bottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(10,10,11,0.72)',
  },
  tagText: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 1, color: colors.text, textTransform: 'uppercase' },
});
