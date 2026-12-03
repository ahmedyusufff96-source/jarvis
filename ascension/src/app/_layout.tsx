import {
  CormorantGaramond_500Medium,
  CormorantGaramond_500Medium_Italic,
  CormorantGaramond_600SemiBold,
} from '@expo-google-fonts/cormorant-garamond';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Celebration } from '../components/Celebration';
import { effectiveToday } from '../store/derived';
import { rescheduleAll } from '../lib/notifications';
import { supabase } from '../lib/supabase';
import { flush, setSyncEnabled } from '../lib/sync';
import { useApp } from '../store';
import { colors } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, text: colors.text, border: colors.border, primary: colors.gold },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_500Medium,
    CormorantGaramond_500Medium_Italic,
    CormorantGaramond_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const hydrated = useApp((s) => s.hydrated);
  const ready = (fontsLoaded || !!fontError) && hydrated;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // Sync: on when signed in; flush whenever the app returns to the foreground.
  const authMode = useApp((s) => s.auth.mode);
  useEffect(() => {
    if (!ready) return;
    setSyncEnabled(authMode === 'cloud');
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        void flush();
        useApp.getState().evaluateAchievements(); // e.g. a phase was reached overnight
      }
    });
    const auth = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && useApp.getState().auth.mode === 'cloud') {
        useApp.getState().setAuth({ mode: 'local', userId: null, email: null });
      }
    });
    return () => {
      sub.remove();
      auth?.data.subscription.unsubscribe();
    };
  }, [ready, authMode]);

  // Keep local reminders in step with settings and the program dates.
  const reminders = useApp((s) => s.reminders);
  const startDate = useApp((s) => s.profile?.startDate ?? null);
  useEffect(() => {
    if (!ready || !startDate) return;
    void rescheduleAll(reminders, startDate, effectiveToday(useApp.getState())).catch(() => {});
  }, [ready, reminders, startDate]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }}>
            <Stack.Screen name="index" options={{ animation: 'none' }} />
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="support" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="capture" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack>
          <Celebration />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
