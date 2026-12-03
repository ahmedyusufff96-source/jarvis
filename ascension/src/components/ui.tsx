import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';

import { useApp } from '../store';
import { colors, fonts, radius, space, type } from '../theme';
import { Icon, type IconName } from './Icon';

export function haptic(kind: 'light' | 'success' | 'select' = 'light') {
  if (Platform.OS === 'web' || !useApp.getState().settings.haptics) return;
  if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else if (kind === 'select') void Haptics.selectionAsync();
  else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

type TP = TextProps & { style?: StyleProp<TextStyle>; children?: ReactNode };
export const Hero = ({ style, ...p }: TP) => <Text {...p} style={[type.hero, style]} />;
export const Title = ({ style, ...p }: TP) => <Text {...p} style={[type.title, style]} />;
export const Heading = ({ style, ...p }: TP) => <Text {...p} style={[type.heading, style]} />;
export const Body = ({ style, ...p }: TP) => <Text {...p} style={[type.body, style]} />;
export const Strong = ({ style, ...p }: TP) => <Text {...p} style={[type.bodyStrong, style]} />;
export const Small = ({ style, ...p }: TP) => <Text {...p} style={[type.small, style]} />;
export const Label = ({ style, ...p }: TP) => <Text {...p} style={[type.label, style]} />;
export const Em = ({ style, ...p }: TP) => (
  <Text {...p} style={[{ fontFamily: fonts.displayItalic, color: colors.gold }, style]} />
);

export function SupportButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Support and help resources"
      hitSlop={12}
      onPress={() => router.push('/support')}
      style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
    >
      <Icon name="shield" size={20} color={colors.textDim} />
    </Pressable>
  );
}

export function BackButton({ onPress }: { onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={12}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
    >
      <Icon name="chevronLeft" size={20} color={colors.textDim} />
    </Pressable>
  );
}

export function Screen({
  children,
  scroll = true,
  header,
  back,
  support = true,
  footer,
  contentStyle,
  glow,
}: {
  glow?: boolean;
  children: ReactNode;
  scroll?: boolean;
  header?: ReactNode;
  back?: boolean | (() => void);
  support?: boolean;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const top = (
    <View style={styles.topBar}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flex: 1 }}>
        {back ? <BackButton onPress={typeof back === 'function' ? back : undefined} /> : null}
        {header}
      </View>
      {support ? <SupportButton /> : null}
    </View>
  );
  const body = scroll ? (
    <ScrollView
      style={styles.scroller}
      contentContainerStyle={[styles.scroll, { paddingBottom: footer ? space.xl : insets.bottom + 110 }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.scroll, { flex: 1 }, contentStyle]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {glow ? (
        <LinearGradient
          colors={['rgba(201,169,110,0.16)', 'rgba(201,169,110,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.55 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      <View style={styles.column}>
        {top}
        {body}
        {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>{footer}</View> : null}
      </View>
    </SafeAreaView>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
  accessibilityHint,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const v = buttonVariants[variant];
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={accessibilityHint}
      disabled={disabled || loading}
      onPressIn={() => (scale.value = withSpring(0.97, { damping: 20, stiffness: 400 }))}
      onPressOut={() => (scale.value = withSpring(1, { damping: 20, stiffness: 400 }))}
      onPress={() => {
        haptic('light');
        onPress?.();
      }}
      style={[styles.btn, v.box, disabled && { opacity: 0.4 }, anim, style]}
    >
      {loading ? (
        <ActivityIndicator color={v.text.color} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={v.text.color as string} /> : null}
          <Text style={[styles.btnText, v.text]}>{title}</Text>
        </>
      )}
    </AnimatedPressable>
  );
}

const buttonVariants: Record<string, { box: ViewStyle; text: TextStyle }> = {
  primary: { box: { backgroundColor: colors.gold }, text: { color: '#17130C' } },
  secondary: { box: { borderWidth: 1, borderColor: colors.goldLine, backgroundColor: colors.goldWash }, text: { color: colors.goldHi } },
  ghost: { box: { backgroundColor: 'transparent' }, text: { color: colors.textDim } },
  danger: { box: { borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerWash }, text: { color: colors.danger } },
};

export function Card({
  children,
  style,
  onPress,
  accent,
  accessibilityLabel,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accent?: boolean;
  accessibilityLabel?: string;
}) {
  const s = [styles.card, accent && styles.cardAccent, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        haptic('select');
        onPress();
      }}
      style={({ pressed }) => [...s, pressed && { backgroundColor: colors.surfaceHi }]}
    >
      {children}
    </Pressable>
  );
}

export function Row({ children, style, gap = space.md }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }, style]} />;
}

export function Section({ label, children, right, style }: { label: string; children: ReactNode; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: space.md, marginTop: space.xxl }, style]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>{label}</Label>
        {right}
      </Row>
      {children}
    </View>
  );
}

export function ProgressBar({ value, height = 4, style }: { value: number; height?: number; style?: StyleProp<ViewStyle> }) {
  const w = useAnimatedStyle(() => ({ width: withTiming(`${Math.max(0, Math.min(1, value)) * 100}%`, { duration: 500 }) }), [value]);
  return (
    <View style={[{ height, borderRadius: height, backgroundColor: colors.border, overflow: 'hidden' }, style]}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: colors.gold }, w]} />
    </View>
  );
}

export function Ring({ value, size = 120, stroke = 6, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.goldHi} />
            <Stop offset="1" stopColor={colors.goldLo} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#g)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      onPress={
        onPress
          ? () => {
              haptic('select');
              onPress();
            }
          : undefined
      }
      style={[styles.chip, selected && styles.chipOn, style]}
    >
      {icon ? <Icon name={icon} size={14} color={selected ? colors.goldHi : colors.muted} /> : null}
      <Text style={[styles.chipText, selected && { color: colors.goldHi }]}>{label}</Text>
    </Pressable>
  );
}

export function Choice({
  label,
  selected,
  onPress,
  multi,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  multi?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptic('select');
        onPress();
      }}
      style={({ pressed }) => [styles.choice, selected && styles.choiceOn, pressed && !selected && { backgroundColor: colors.surfaceHi }]}
    >
      <Text style={[styles.choiceText, selected && { color: colors.text }]}>{label}</Text>
      <View style={[multi ? styles.box : styles.radio, selected && styles.radioOn]}>
        {selected ? <Icon name="check" size={13} color="#17130C" strokeWidth={2.4} /> : null}
      </View>
    </Pressable>
  );
}

export function Field({ label, hint, style, ...p }: TextInputProps & { label?: string; hint?: string }) {
  return (
    <View style={{ gap: space.sm }}>
      {label ? <Label>{label}</Label> : null}
      <TextInput placeholderTextColor={colors.faint} selectionColor={colors.gold} {...p} style={[styles.input, style]} />
      {hint ? <Small>{hint}</Small> : null}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const x = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(value ? 20 : 0, { damping: 18, stiffness: 260 }) }] }), [value]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        haptic('select');
        onChange(!value);
      }}
      hitSlop={8}
      style={[styles.toggle, value && { backgroundColor: colors.gold, borderColor: colors.gold }]}
    >
      <Animated.View style={[styles.knob, value && { backgroundColor: '#17130C' }, x]} />
    </Pressable>
  );
}

export function ListItem({
  icon,
  title,
  subtitle,
  right,
  onPress,
  danger,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: PressableProps['onPress'];
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.listItem, pressed && { backgroundColor: colors.surfaceHi }]}
    >
      {icon ? (
        <View style={styles.listIcon}>
          <Icon name={icon} size={18} color={danger ? colors.danger : colors.gold} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Strong style={danger && { color: colors.danger }}>{title}</Strong>
        {subtitle ? <Small>{subtitle}</Small> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevronRight" size={16} color={colors.faint} /> : null)}
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 1, max = 5, labels }: { value: number; onChange: (n: number) => void; min?: number; max?: number; labels?: [string, string] }) {
  const items = Array.from({ length: max - min + 1 }, (_, i) => i + min);
  return (
    <View style={{ gap: space.sm }}>
      <Row gap={space.sm}>
        {items.map((n) => (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === n }}
            accessibilityLabel={`${n} of ${max}`}
            onPress={() => {
              haptic('select');
              onChange(n);
            }}
            style={[styles.step, value === n && styles.stepOn, value > n && { borderColor: colors.goldLine }]}
          >
            <Text style={[styles.stepText, value === n && { color: '#17130C' }]}>{n}</Text>
          </Pressable>
        ))}
      </Row>
      {labels ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Small>{labels[0]}</Small>
          <Small>{labels[1]}</Small>
        </Row>
      ) : null}
    </View>
  );
}

export function Pill({ children, tone = 'gold' }: { children: ReactNode; tone?: 'gold' | 'muted' }) {
  return (
    <View style={[styles.pill, tone === 'muted' && { backgroundColor: colors.surfaceHi, borderColor: colors.border }]}>
      <Text style={[styles.pillText, tone === 'muted' && { color: colors.muted }]}>{children}</Text>
    </View>
  );
}

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={26} color={colors.gold} />
      </View>
      <Heading style={{ textAlign: 'center' }}>{title}</Heading>
      <Body style={{ textAlign: 'center', maxWidth: 300 }}>{body}</Body>
      {action}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  column: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  // The header must stay above (and tappable over) scrolled content.
  scroller: { flex: 1, overflow: 'hidden' },
  topBar: {
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    height: 52,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgRaised,
  },
  scroll: { paddingHorizontal: space.xl, paddingTop: space.md },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.sm, backgroundColor: colors.bg },
  btn: {
    height: 54,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.xl,
  },
  btnText: { fontFamily: fonts.bodySemi, fontSize: 15, letterSpacing: 0.2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: space.lg,
  },
  cardAccent: { borderColor: colors.goldLine, backgroundColor: '#17150F' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgRaised,
  },
  chipOn: { borderColor: colors.goldLine, backgroundColor: colors.goldWash },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textDim },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 58,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: space.md,
  },
  choiceOn: { borderColor: colors.gold, backgroundColor: '#18150E' },
  choiceText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textDim, flex: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderHi, alignItems: 'center', justifyContent: 'center' },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.borderHi, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  input: {
    minWidth: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.lg,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.text,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderHi,
    backgroundColor: colors.surfaceHi,
    padding: 3,
  },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.textDim },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, minHeight: 60 },
  listIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.goldWash, alignItems: 'center', justifyContent: 'center' },
  step: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  stepText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.textDim },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.goldWash,
    borderWidth: 1,
    borderColor: colors.goldLine,
    alignSelf: 'flex-start',
  },
  pillText: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 0.8, color: colors.goldHi, textTransform: 'uppercase' },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.goldLine,
    backgroundColor: colors.goldWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
