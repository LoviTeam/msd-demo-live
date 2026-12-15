// Arranque de Anam (port de schaer-anam-boot.js, 30 nov 2026). Caso real: con
// el tope de sesiones de Anam el token devuelve 200 pero la unión falla, y la
// demo caía a la voz del navegador con el orbe. Ahora: se registra por qué,
// se reintenta 2 veces (0,8 s y 2 s, 12 s por intento) y, si no, solo un
// mensaje en pantalla con "reintentar". Nunca speechSynthesis.
// Sin secretos: no se guarda ni se registra ningún token ni clave.

export const LOVI_BUILD = 'msd-v2-1';
export const ANAM_BOOT_ATTEMPTS = 3; // 1 + 2 reintentos
export const ANAM_BOOT_BACKOFF_MS = [0, 800, 2000];
export const ANAM_INIT_TIMEOUT_MS = 12000;

export function safeAnamDetail(data) {
  if (data == null || data === '') return null;
  if (typeof data === 'number' || typeof data === 'boolean') return data;
  if (typeof data !== 'object') {
    const s = String(data);
    if (/sessiontoken|api[_-]?key|bearer\s+[a-z0-9._-]+|sk-|authorization/i.test(s)) return '[redacted]';
    return s.slice(0, 240);
  }
  const out = {};
  const keep = ['error', 'message', 'code', 'status', 'statusCode', 'reason', 'limit', 'limit_reached', 'errorCode', 'type', 'detail'];
  for (const k of keep) {
    if (data[k] == null) continue;
    out[k] = safeAnamDetail(data[k]);
  }
  return Object.keys(out).length ? out : null;
}

export function anamBootDelay(attempt) {
  const n = Math.max(0, Number(attempt) || 0);
  return ANAM_BOOT_BACKOFF_MS[n] != null ? ANAM_BOOT_BACKOFF_MS[n] : ANAM_BOOT_BACKOFF_MS[ANAM_BOOT_BACKOFF_MS.length - 1];
}

// HTML de un deploy y JS de otro (caché): se recarga UNA vez.
export function shouldReloadForBuildMismatch({ htmlBuild, jsBuild, alreadyReloaded } = {}) {
  const html = String(htmlBuild || '').trim();
  const js = String(jsBuild || '').trim();
  if (!html || !js || html === js) return false;
  return !alreadyReloaded;
}

export function classifyAnamBoot({ token, status, error, connected } = {}) {
  if (connected) return { ok: true, reason: 'ok' };
  if (!token && (status == null || status === 0)) return { ok: false, reason: 'no-token', status: status || 0, detail: safeAnamDetail(error) };
  if (!token) return { ok: false, reason: 'token-http', status, detail: safeAnamDetail(error) };
  if (error && String(error.reason || error.code || error.error || '') === 'init-timeout') {
    return { ok: false, reason: 'init-timeout', status: status || 200, detail: safeAnamDetail(error) };
  }
  return { ok: false, reason: 'init-error', status: status || 200, detail: safeAnamDetail(error) };
}

export function unavailableText(name) {
  const who = String(name || '').trim() || 'LOVI';
  return `${who} konnte nicht starten. Bitte erneut versuchen.`;
}
