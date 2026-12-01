import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Both values are public by design (they ship inside the app); access is enforced by RLS. */
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

export const supabaseConfigured = URL.length > 0 && KEY.length > 0;

let client: SupabaseClient | null = null;

export function sb(): SupabaseClient {
  if (!supabaseConfigured) throw new Error('Supabase is not configured (see .env.example)');
  if (!client) {
    client = createClient(URL, KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
    // On mobile, only refresh the session while the app is in the foreground.
    if (Platform.OS !== 'web') {
      AppState.addEventListener('change', (s) => {
        if (s === 'active') client!.auth.startAutoRefresh();
        else client!.auth.stopAutoRefresh();
      });
    }
  }
  return client;
}
