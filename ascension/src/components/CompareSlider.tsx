// Before/after comparison: two stacked images, the "after" clipped by a
// draggable divider. Gesture-driven (RNGH Pan) + Reanimated, so it stays on
// the UI thread at 60fps.

import { Image } from 'expo-image';
import { useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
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
  const downRef = useRef(false);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const pan = useMemo(() => Gesture.Pan()
    .minDistance(0)
    .activeOffsetX([-4, 4])
    .failOffsetY([-18, 18])
    .onBegin((e) => {
      if (width > 0) {
        start.value = Math.min(1, Math.max(0, e.x / width));
        x.value = withSpring(start.value, { damping: 30, stiffness: 400 });
      }
    })
    .onUpdate((e) => {
      // Absolute position, not start + translation: robust if the gesture
      // begins on the handle or the spring from onBegin is still running.
      if (width > 0) x.value = Math.min(1, Math.max(0, e.x / width));
    }), [width, x, start]);

  const clip = useAnimatedStyle(() => ({ width: x.value * width }));
  const handle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * width - 22 }] }));
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * width - 1 }] }));
  const height = width / aspect;

  // On web, plain pointer events with pointer capture track the cursor
  // exactly; the gesture handler is used on iOS/Android.
  const webDrag =
    Platform.OS === 'web'
      ? (() => {
          const down = downRef;
          const at = (e: { nativeEvent: { clientX: number }; currentTarget: unknown }) => {
            const el = e.currentTarget as HTMLElement;
            const r = el.getBoundingClientRect();
            x.value = Math.min(1, Math.max(0, (e.nativeEvent.clientX - r.left) / r.width));
          };
          return {
            onPointerDown: (e: any) => {
              down.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture?.(e.nativeEvent.pointerId);
              at(e);
            },
            onPointerMove: (e: any) => down.current && at(e),
            onPointerUp: () => (down.current = false),
            onPointerCancel: () => (down.current = false),
          };
        })()
      : {};

  const body = (
      <View
        {...webDrag}
        onLayout={onLayout}
        style={[s.wrap, { height: height || 300 }, Platform.OS === 'web' ? ({ touchAction: 'pan-y', cursor: 'ew-resize', userSelect: 'none' } as object) : null]}
        accessible
        accessibilityLabel={`Before and after comparison: ${beforeLabel} and ${afterLabel}. Drag to compare.`}
        accessibilityRole="adjustable"
      >
        {width > 0 ? (
          <>
            <Image pointerEvents="none" draggable={false} source={{ uri: after }} style={[s.img, { width, height }]} contentFit="cover" />
            <Animated.View pointerEvents="none" style={[s.clip, { height }, clip]}>
              <Image pointerEvents="none" draggable={false} source={{ uri: before }} style={[s.img, { width, height }]} contentFit="cover" />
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
  );
  return Platform.OS === 'web' ? body : <GestureDetector gesture={pan}>{body}</GestureDetector>;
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
