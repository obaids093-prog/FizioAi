import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSession } from './supabaseAuth';

function normalizeApiBase(raw) {
  const cleaned = (raw || 'http://localhost:5000/api/v1').trim().replace(/\/+$/, '');
  return cleaned.endsWith('/api/v1') ? cleaned : `${cleaned}/api/v1`;
}

const API_BASE = normalizeApiBase(process.env.EXPO_PUBLIC_API_BASE_URL);
const CACHED_PLAN_KEY = 'fizioai_cached_patient_plan';
const DEFAULT_TIMEOUT_MS = 90000;

export function formatFriendlyError(input, lang = 'en') {
  const isUr = lang === 'ur';
  if (!input) return { message: '', code: '' };

  const rawMsg = typeof input === 'string' ? input : (input.message || '');
  const rawCode = typeof input === 'object' ? (input.code || '') : '';
  const status = typeof input === 'object' ? input.status : undefined;
  const low = rawMsg.toLowerCase();

  if (
    rawCode === 'TIMEOUT' ||
    (typeof input === 'object' && input.name === 'AbortError') ||
    low.includes('timed out') ||
    low.includes('waking up') ||
    status === 502 ||
    status === 504 ||
    (status === 503 && rawCode !== 'DB_MIGRATION_REQUIRED')
  ) {
    return {
      message: isUr
        ? 'سرور جاگ رہا ہے، براہ کرم ایک منٹ انتظار کریں'
        : 'Server is waking up, please wait a minute',
      code: rawCode || (status ? String(status) : 'TIMEOUT'),
    };
  }

  if (
    rawCode === 'NET_ERR' ||
    low.includes('failed to fetch') ||
    low.includes('network request failed') ||
    low.includes('load failed') ||
    low.includes('networkerror') ||
    low.includes('could not reach server')
  ) {
    return {
      message: isUr
        ? 'سرور سے رابطہ نہیں ہو سکا۔ اپنا انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں'
        : 'Cannot reach the server. Check your internet and try again',
      code: rawCode || 'NET_ERR',
    };
  }

  return {
    message: rawMsg.replace(/\s*\(code [^)]+\)\s*$/i, '').trim(),
    code: rawCode || (status ? String(status) : ''),
  };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    const out = new Error(
      err?.name === 'AbortError'
        ? 'Server is waking up, please wait a minute'
        : 'Cannot reach the server. Check your internet and try again'
    );
    out.code = err?.name === 'AbortError' ? 'TIMEOUT' : 'NET_ERR';
    throw out;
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

export async function listPatients({ includeArchived = false, archivedOnly = false, query = '' } = {}) {
  const headers = await authHeaders();
  const params = new URLSearchParams();
  if (includeArchived) params.set('include_archived', 'true');
  if (archivedOnly) params.set('archived', 'true');
  if (query.trim()) params.set('q', query.trim());
  const qs = params.toString();
  const res = await fetchWithTimeout(`${API_BASE}/patients${qs ? `?${qs}` : ''}`, { headers });
  return handleJson(res);
}

export async function createPatient(payload) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/patients`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function getPatientDetail(patientId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/patients/${patientId}`, { headers });
  return handleJson(res);
}

export async function updatePatient(patientId, payload) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/patients/${patientId}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function archivePatient(patientId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/patients/${patientId}/archive`, {
    method: 'POST',
    headers,
  });
  return handleJson(res);
}

export async function restorePatient(patientId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/patients/${patientId}/restore`, {
    method: 'POST',
    headers,
  });
  return handleJson(res);
}

export async function deletePatientForever(patientId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/patients/${patientId}`, {
    method: 'DELETE',
    headers,
  });
  return handleJson(res);
}

export async function listPlans({ status = '', includeArchived = true } = {}) {
  const headers = await authHeaders();
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (includeArchived) params.set('include_archived', 'true');
  const qs = params.toString();
  const res = await fetchWithTimeout(`${API_BASE}/plans${qs ? `?${qs}` : ''}`, { headers });
  return handleJson(res);
}

export async function duplicatePlan(planId, targetPatientId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${planId}/duplicate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ target_patient_id: targetPatientId }),
  });
  return handleJson(res);
}

export async function extendShareLink(planId, days = 30) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${planId}/extend-share`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ days }),
  });
  return handleJson(res);
}

export async function archivePlan(planId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${planId}/archive`, {
    method: 'POST',
    headers,
  });
  return handleJson(res);
}

export async function restorePlan(planId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/plans/${planId}/restore`, {
    method: 'POST',
    headers,
  });
  return handleJson(res);
}

export async function fetchProfile() {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/profile`, { headers });
  return handleJson(res);
}

export async function updateProfile(payload) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/profile`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function uploadProfilePhoto(asset) {
  const session = await getSession();
  const formData = new FormData();
  const ext = (asset.uri?.split('.').pop() || 'jpg').toLowerCase();
  const mime = asset.mimeType || (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
  formData.append('photo', {
    uri: asset.uri,
    name: asset.fileName || `avatar.${ext}`,
    type: mime,
  });

  const res = await fetchWithTimeout(`${API_BASE}/profile/photo`, {
    method: 'POST',
    headers: {
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: formData,
  });
  return handleJson(res);
}

export async function deleteAccount() {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/profile`, {
    method: 'DELETE',
    headers,
  });
  return handleJson(res);
}

export async function submitCallbackRequest(payload) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/callbacks`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function resolveCallbackRequest(callbackId) {
  const headers = await authHeaders();
  const res = await fetchWithTimeout(`${API_BASE}/callbacks/${encodeURIComponent(callbackId)}/resolve`, {
    method: 'PATCH',
    headers,
  });
  return handleJson(res);
}
