// Face ID / fingerprint guard for the Progress & Photos area.
import * as LocalAuthentication from 'expo-local-authentication';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';

export async function biometricAvailable(): Promise<{ ok: boolean; label: string }> {
  if (Platform.OS === 'web') return { ok: false, label: 'Biometrics' };
  const [hw, enrolled, types] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);
  const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
  return { ok: hw && enrolled, label: face ? (Platform.OS === 'ios' ? 'Face ID' : 'Face unlock') : Platform.OS === 'ios' ? 'Touch ID' : 'Fingerprint' };
}

export async function authenticate(reason = 'Unlock your progress'): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    fallbackLabel: 'Use passcode',
    disableDeviceFallback: false,
  });
  return res.success;
}

/** In-memory unlock state. Re-locks whenever the app goes to the background. */
export const useLock = create<{ unlocked: boolean; set: (v: boolean) => void }>((set) => ({
  unlocked: false,
  set: (unlocked) => set({ unlocked }),
}));

AppState.addEventListener('change', (s) => {
  if (s === 'background') useLock.getState().set(false);
});
