// Supabase client — only created when the project is configured. Without it
// the app runs fully on-device ("local mode"), which is also the privacy
// default for anyone who never makes an account.
//
// Only the public anon key ever ships in the app. The service-role key lives
// in the delete-account Edge Function's server-side env.

import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const PHOTO_BUCKET = 'progress-photos';
export const SIGNED_URL_TTL_SECONDS = 120;

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

export const cloudAvailable = () => supabase !== null;
