import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'fizioai_supabase_session';
const isWeb = Platform.OS === 'web';

const storage = {
  getItem: (key) => (isWeb ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key)),
  setItem: (key, val) => (isWeb ? AsyncStorage.setItem(key, val) : SecureStore.setItemAsync(key, val)),
  removeItem: (key) => (isWeb ? AsyncStorage.removeItem(key) : SecureStore.deleteItemAsync(key)),
};

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

function assertConfigured() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Supabase URL and Anon Key must be configured in mobile/.env.');
  }
}

async function authRequest(path, body, token = null) {
  assertConfigured();
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.msg || data.error_description || data.error || `Auth error (${res.status})`);
  }
  return data;
}

export async function saveSession(session) {
  if (!session) {
    await storage.removeItem(SESSION_KEY);
    return;
  }
  await storage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function getSession() {
  const raw = await storage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token) return null;
    if (parsed.expires_at && parsed.expires_at * 1000 < Date.now() + 30000 && parsed.refresh_token) {
      try {
        return await refreshSession(parsed.refresh_token);
      } catch {
        await saveSession(null);
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function refreshSession(refreshToken) {
  const data = await authRequest('/token?grant_type=refresh_token', { refresh_token: refreshToken });
  await saveSession(data);
  return data;
}

export async function signUp({ email, password, fullName, role }) {
  const data = await authRequest('/signup', {
    email: email.trim(),
    password,
    data: { full_name: fullName.trim(), role },
  });
  if (data.access_token) {
    await saveSession(data);
  }
  return data;
}

export async function signIn({ email, password }) {
  const data = await authRequest('/token?grant_type=password', {
    email: email.trim(),
    password,
  });
  await saveSession(data);
  return data;
}

export async function resetPassword(email) {
  await authRequest('/recover', { email: email.trim() });
}

export async function updatePassword(newPassword) {
  const session = await getSession();
  if (!session?.access_token) {
    throw new Error('Session expired. Please sign in again.');
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ password: newPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error_description || data.msg || data.message || 'Could not update password');
  }
  return data;
}

export async function signOut() {
  const session = await getSession();
  if (session?.access_token) {
    try {
      await authRequest('/logout', {}, session.access_token);
    } catch {
      // Clear local session regardless
    }
  }
  await saveSession(null);
}
