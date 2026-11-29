import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSession } from './supabaseAuth';

const API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');
const CACHED_PLAN_KEY = 'fizioai_cached_patient_plan';
const DEFAULT_TIMEOUT_MS = 90000;

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out after 90 seconds. The server may still be waking up — please tap Retry.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function wakeServer(timeoutMs = DEFAULT_TIMEOUT_MS) {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/health`, {}, timeoutMs);
    return res.ok;
  } catch {
    return false;
  }
}

async function authHeaders() {
  const session = await getSession();
  if (!session?.access_token) {
    throw new Error('Session expired. Please log in again.');
  }
  return {
    Authorization: `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
  };
}

async function handleJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const baseMsg = data.error || `Request failed (${res.status}).`;
    const code = data.code || (res.status >= 400 ? String(res.status) : '');
    const msg = code && !baseMsg.includes(code) ? `${baseMsg} (code ${code})` : baseMsg;
    const err = new Error(msg);
    err.code = code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function transcribeAudioFile(uri, durationSeconds) {
  const session = await getSession();
  if (!session?.access_token) throw new Error('Session expired. Please log in again.');

  const form = new FormData();
  form.append('audio', {
    uri,
    name: 'recording.m4a',
    type: 'audio/mp4',
  });
  if (durationSeconds) {
    form.append('duration_seconds', String(Math.round(durationSeconds)));
  }

  const res = await fetchWithTimeout(`${API_BASE}/transcribe`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}` },
    body: form,
  });
  return handleJson(res);
}

export async function generatePlan(payload) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/generate`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function getPlan(planId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${encodeURIComponent(planId)}`, { headers });
  return handleJson(res);
}

export async function updatePlan(planId, payload) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${encodeURIComponent(planId)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function deletePlan(planId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
    headers,
  });
  return handleJson(res);
}

export async function approvePlan(planId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${encodeURIComponent(planId)}/approve`, {
    method: 'POST',
    headers,
  });
  return handleJson(res);
}

export async function sharePlan(planId, expiresInDays = 30) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${encodeURIComponent(planId)}/share`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ expires_in_days: expiresInDays }),
  });
  return handleJson(res);
}

export async function revokeShareLink(token) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/share/${encodeURIComponent(token)}`, {
    method: 'DELETE',
    headers,
  });
  return handleJson(res);
}

export async function recordCompletion({ planId, planExerciseId, painLevel = 'none', completed = true }) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      plan_id: planId,
      plan_exercise_id: planExerciseId,
      pain_level: painLevel,
      completed,
    }),
  });
  return handleJson(res);
}

export async function fetchProgress() {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/progress`, { headers });
  const data = await handleJson(res);
  if (data.role === 'patient' && data.plan) {
    await AsyncStorage.setItem(CACHED_PLAN_KEY, JSON.stringify(data));
  }
  return data;
}

export async function getCachedProgress() {
  const raw = await AsyncStorage.getItem(CACHED_PLAN_KEY);
  return raw ? JSON.parse(raw) : null;
}
