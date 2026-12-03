import { Tabs } from 'expo-router/js-tabs';
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../components/Icon';
import { haptic } from '../../components/ui';
import { colors, fonts } from '../../theme';

const TABS: Record<string, { label: string; icon: string }> = {
  today: { label: 'Today', icon: 'today' },
  plan: { label: 'Plan', icon: 'map' },
  progress: { label: 'Progress', icon: 'progress' },
  record: { label: 'Record', icon: 'record' },
  you: { label: 'You', icon: 'user' },
};

function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const Bg = Platform.OS === 'ios' ? BlurView : View;
  return (
    <Bg intensity={40} tint="dark" style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={s.inner}>
        {state.routes.map((route, index) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              onPress={() => {
                const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) {
                  haptic('select');
                  navigation.navigate(route.name);
                }
              }}
              style={s.tab}
            >
              <Icon name={meta.icon} size={22} color={focused ? colors.goldHi : colors.muted} strokeWidth={focused ? 1.8 : 1.5} />
              <Text style={[s.label, focused && { color: colors.goldHi }]}>{meta.label}</Text>
              <View style={[s.dot, focused && { backgroundColor: colors.gold }]} />
            </Pressable>
          );
        })}
      </View>
    </Bg>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="today" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="record" />
      <Tabs.Screen name="you" />
    </Tabs>
  );
}

const s = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: Platform.OS === 'ios' ? 'rgba(10,10,11,0.72)' : 'rgba(10,10,11,0.97)',
  },
  inner: { flexDirection: 'row', maxWidth: 560, width: '100%', alignSelf: 'center', paddingTop: 10 },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 10.5, letterSpacing: 0.3, color: colors.muted },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent', marginTop: 1 },
});
