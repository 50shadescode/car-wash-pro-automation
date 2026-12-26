const baseUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = process.env.SUPABASE_ANON_KEY || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function assertSupabaseConfig() {
  if (!baseUrl || !anonKey || !serviceRoleKey) {
    throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY must be configured.');
  }
}

async function requestJson(url, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) {
    const error = new Error(data?.message || data?.msg || data?.hint || 'Supabase request failed.');
    error.status = response.status;
    error.code = data?.code;
    error.details = data?.details;
    throw error;
  }
  return data;
}

function serviceHeaders(extra = {}) {
  assertSupabaseConfig();
  return { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`, ...extra };
}

async function dbRequest(path, options = {}) {
  return requestJson(`${baseUrl}/rest/v1/${path}`, {
    ...options,
    headers: serviceHeaders({
      Prefer: options.prefer || 'return=representation',
      ...(options.headers || {})
    })
  });
}

async function authRequest(path, { method = 'GET', body, accessToken, admin = false } = {}) {
  assertSupabaseConfig();
  const key = admin ? serviceRoleKey : anonKey;
  return requestJson(`${baseUrl}/auth/v1/${path}`, {
    method,
    body,
    headers: {
      apikey: key,
      Authorization: `Bearer ${accessToken || key}`
    }
  });
}

module.exports = { assertSupabaseConfig, dbRequest, authRequest };
