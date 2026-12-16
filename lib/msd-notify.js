// MSD Tiergesundheit: avisos reales al cerrar la selección.
//  - WhatsApp con el resumen (Zernio, cuenta compartida "Lovi MSD Demo").
//  - Llamada saliente del asesor (agente de voz MSD en ElevenLabs).
// Las claves y los IDs salen SOLO del entorno del site. Sin claves, cada aviso
// devuelve un error claro (503 not-configured), nunca un 204 falso.
// No toca webhooks, agentes ni números: solo envía y llama.
'use strict';

const env = (k, d = '') => (process.env[k] || d).trim();

const ZERNIO_BASE = 'https://zernio.com/api/v1';
const ZERNIO_V2 = 'https://api.zernio.com/v2';
const OUTBOUND = {
  sip: 'https://api.elevenlabs.io/v1/convai/sip-trunk/outbound-call',
  twilio: 'https://api.elevenlabs.io/v1/convai/twilio/outbound-call',
};
const DEST_COOLDOWN_MS = 15 * 60 * 1000;
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_MAX = 5;
const DUMMY = new Set(['600111222', '5550100100']);

let fetchImpl = (...a) => fetch(...a);
function setFetch(f) { fetchImpl = f; }

// ---------- catálogo (los nombres salen del servidor, no del navegador) ----------
let CATALOG = null;
function catalog() {
  if (CATALOG) return CATALOG;
  try {
    // require, no readFile: Netlify empaqueta el JSON con la función.
    const raw = require('../dist/data/msd-products.json');
    CATALOG = new Map((raw.items || []).map((p) => [p.id, p]));
  } catch (e) { CATALOG = new Map(); }
  return CATALOG;
}
function itemsFrom(list) {
  const out = [];
  for (const it of Array.isArray(list) ? list.slice(0, 20) : []) {
    const p = catalog().get(String(it && it.id));
    if (!p) continue;
    const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
    out.push({ id: p.id, name: p.name, qty });
  }
  return out;
}
function itemsLine(items) {
  return items.map((i) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name)).join(', ');
}

// ---------- teléfonos ----------
const digits = (s) => String(s || '').replace(/\D/g, '');
function isDummy(phone) {
  const d = digits(phone);
  return DUMMY.has(d.slice(-9)) || DUMMY.has(d.slice(-10));
}
function isPremium(d) {
  if (/^34(803|806|807|901|902|905|907)/.test(d)) return true;
  if (/^49(900|137|138|180|118)/.test(d)) return true;
  if (d.startsWith('1') && d.length === 11 && (d.slice(1, 4) === '900' || d.slice(4, 7) === '976')) return true;
  return false;
}
// E.164 obligatorio (+ o 00). El front de MSD ya da +49… o +34 …
function e164(phone) {
  let c = String(phone || '').trim().replace(/[^\d+]/g, '');
  if (c.startsWith('00')) c = '+' + c.slice(2);
  if (!c.startsWith('+')) return { error: 'bad-phone' };
  const d = c.slice(1);
  if (!/^[1-9]\d{7,14}$/.test(d)) return { error: 'bad-phone' };
  if (isPremium(d)) return { error: 'premium' };
  return { to: '+' + d };
}
// Lista de destinos permitidos (números completos o prefijos, separados por
// comas). En el servicio de pruebas = solo el móvil de prueba de Andrés.
function allowList() {
  return env('MSD_NOTIFY_ALLOWLIST').split(',').map((s) => s.trim().replace(/[^\d+]/g, '')).filter(Boolean);
}
function allowed(to) {
  const list = allowList();
  if (!list.length) return true;
  return list.some((p) => to.startsWith(p.startsWith('+') ? p : '+' + p));
}
function allowlistOpen() {
  return allowed('+99912345678');
}

function firstName(name) {
  const w = String(name || '').trim().split(/\s+/)[0] || '';
  if (!w || /^(ja|nein|ok|okay|gut|hallo|kunde|guest|customer)$/i.test(w)) return '';
  return w.slice(0, 40);
}
const oneLine = (v, max = 300) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

function howLine(fulfill, address) {
  if (fulfill === 'delivery') return address ? `Hinweis an die Praxisadresse: ${oneLine(address, 120)}.` : 'Hinweis an die Praxisadresse.';
  return 'Sie besprechen die Auswahl in Ihrer Tierarztpraxis.';
}

// ---------- límites (memoria del proceso; frena abuso, no es cuota global) ----------
const ipHits = new Map();
const sentWa = new Map();
const called = new Map();
function ipOk(ip) {
  const now = Date.now();
  const k = ip || 'unknown';
  const prev = (ipHits.get(k) || []).filter((t) => now - t < IP_WINDOW_MS);
  if (prev.length >= IP_MAX) { ipHits.set(k, prev); return false; }
  prev.push(now); ipHits.set(k, prev); return true;
}
function cooling(bucket, to) {
  const t = bucket.get(to);
  return t && Date.now() - t < DEST_COOLDOWN_MS;
}
function resetLimits() { ipHits.clear(); sentWa.clear(); called.clear(); }

function fail(status, code, message, detail) {
  return { ok: false, status, error: { code, message, ...(detail ? { detail } : {}) } };
}
function upstreamDetail(data) {
  if (!data) return undefined;
  const s = typeof data === 'string' ? data : JSON.stringify(data);
  return s.slice(0, 400);
}

// ---------- WhatsApp (Zernio) ----------
async function zjson(url, opts) {
  const res = await fetchImpl(url, opts);
  const data = await res.json().catch(() => ({}));
  return { res, data };
}
async function zernioFind(accountId, to, key) {
  const want = digits(to);
  const { res, data } = await zjson(`${ZERNIO_BASE}/inbox/conversations?accountId=${encodeURIComponent(accountId)}&platform=whatsapp&limit=100`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) return null;
  const rows = data.conversations || data.data || [];
  const hit = rows.find((c) => (!c.accountId || c.accountId === accountId)
    && digits(c.participantId || c.participantUsername) === want);
  return hit ? hit.id || hit._id : null;
}

function waText({ name, items, fulfill, address, orderId }) {
  const who = firstName(name);
  return [
    `${who ? `Hallo ${who}` : 'Hallo'}, hier ist LOVI von MSD Tiergesundheit.`,
    `Ihre Auswahl für Ihren Hund (${orderId}): ${itemsLine(items)}.`,
    howLine(fulfill, address),
    'Über Behandlung und Dosierung entscheidet Ihr Tierarzt. Ein Berater ruft Sie in Kürze an.',
  ].join('\n');
}

async function sendWhatsApp({ phone, name, items, fulfill, address, orderId, ip }) {
  const key = env('ZERNIO_API_KEY');
  const accountId = env('MSD_ZERNIO_ACCOUNT_ID');
  if (!key || !accountId) return fail(503, 'not-configured', 'WhatsApp ist nicht konfiguriert (ZERNIO_API_KEY / MSD_ZERNIO_ACCOUNT_ID).');
  if (isDummy(phone)) return fail(400, 'no-phone', 'Keine echte Handynummer.');
  const dest = e164(phone);
  if (dest.error) return fail(400, dest.error, 'Die Nummer braucht Ländervorwahl (+49 …, +34 …).');
  if (!allowed(dest.to)) return fail(403, 'not-allowed', 'Diese Nummer ist für die Demo nicht freigegeben.');
  if (cooling(sentWa, dest.to)) return fail(429, 'cooldown', 'An diese Nummer ging gerade schon eine WhatsApp. Bitte 15 Minuten warten.');
  if (!ipOk(ip)) return fail(429, 'rate-limit', 'Zu viele Anfragen von dieser Verbindung.');
  const to = dest.to.slice(1);
  const body = waText({ name, items, fulfill, address, orderId });
  try {
    // 1) Hilo abierto (el cliente ya escribió y la ventana de 24 h sigue abierta) → texto libre.
    const conv = await zernioFind(accountId, to, key);
    let lastErr = null;
    if (conv) {
      const { res, data } = await zjson(`${ZERNIO_BASE}/inbox/conversations/${encodeURIComponent(conv)}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, message: body }),
      });
      if (res.ok) { sentWa.set(dest.to, Date.now()); return { ok: true, via: 'reply', to: dest.to }; }
      lastErr = { status: res.status, data };
      console.error('[msd wa reply]', res.status, upstreamDetail(data));
    }
    // 2) Sin hilo o fuera de 24 h → plantilla aprobada por Meta (obligatoria para abrir).
    const tpl = env('MSD_WA_TEMPLATE');
    if (!tpl) {
      return fail(lastErr ? 502 : 503, 'no-template',
        'Ohne offenen Chat braucht WhatsApp eine freigegebene Vorlage (MSD_WA_TEMPLATE fehlt).',
        lastErr ? upstreamDetail(lastErr.data) : undefined);
    }
    const params = [
      firstName(name) || 'Kundin, Kunde',
      oneLine(`${itemsLine(items)} (${orderId})`, 900) || '-',
      oneLine(howLine(fulfill, address), 300),
    ];
    const lang = env('MSD_WA_TEMPLATE_LANG', 'de');
    const stamp = String(orderId || Date.now()).replace(/[^\w-]/g, '').slice(0, 40);
    // La lista de Meta tiene la plantilla en "de". El envío viejo no la encontraba.
    const sent = await zjson(`${ZERNIO_V2}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `msd-${stamp}-tpl`,
      },
      body: JSON.stringify({
        accountId,
        to: dest.to,
        template: {
          name: tpl,
          language: lang,
          components: [{
            type: 'body',
            parameters: params.map((text) => ({ type: 'text', text })),
          }],
        },
      }),
    });
    if (sent.res.ok) {
      sentWa.set(dest.to, Date.now());
      return { ok: true, via: 'template', to: dest.to };
    }
    console.error('[msd wa template]', lang, sent.res.status, upstreamDetail(sent.data));
    const missed = sent.res.status === 404 || /template[_ ]not found/i.test(upstreamDetail(sent.data) || '');
    if (missed) {
      const direct = await zjson(`${ZERNIO_V2}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `msd-${stamp}-text`,
        },
        body: JSON.stringify({ accountId, to: dest.to, category: 'utility', message: body }),
      });
      if (direct.res.ok) {
        sentWa.set(dest.to, Date.now());
        return { ok: true, via: 'utility', to: dest.to };
      }
      console.error('[msd wa utility]', direct.res.status, upstreamDetail(direct.data));
    }
    return fail(502, 'zernio-error', `Zernio hat die WhatsApp abgelehnt (HTTP ${sent.res.status}).`, upstreamDetail(sent.data));
  } catch (e) {
    console.error('[msd wa]', e && e.message);
    return fail(502, 'network', 'Zernio nicht erreichbar.', String(e && e.message).slice(0, 200));
  }
}

// ---------- Llamada del asesor (ElevenLabs) ----------
async function placeAdvisorCall({ phone, name, items, fulfill, address, orderId, ip }) {
  const key = env('ELEVENLABS_API_KEY');
  const agentId = env('MSD_ELEVENLABS_AGENT_ID');
  const phoneId = env('MSD_ELEVENLABS_PHONE_NUMBER_ID');
  const provider = env('MSD_ELEVENLABS_PROVIDER', 'sip').toLowerCase();
  if (!key || !agentId || !phoneId) {
    return fail(503, 'not-configured', 'Anruf ist nicht konfiguriert (ELEVENLABS_API_KEY / MSD_ELEVENLABS_AGENT_ID / MSD_ELEVENLABS_PHONE_NUMBER_ID).');
  }
  const endpoint = OUTBOUND[provider];
  if (!endpoint) return fail(500, 'bad-provider', 'MSD_ELEVENLABS_PROVIDER muss sip oder twilio sein.');
  if (isDummy(phone)) return fail(400, 'no-phone', 'Keine echte Handynummer.');
  const dest = e164(phone);
  if (dest.error) return fail(400, dest.error, 'Die Nummer braucht Ländervorwahl (+49 …, +34 …).');
  if (!allowed(dest.to)) return fail(403, 'not-allowed', 'Diese Nummer ist für die Demo nicht freigegeben.');
  if (cooling(called, dest.to)) return fail(429, 'cooldown', 'Diese Nummer wurde gerade schon angerufen. Bitte 15 Minuten warten.');
  if (!ipOk(ip)) return fail(429, 'rate-limit', 'Zu viele Anfragen von dieser Verbindung.');
  const who = firstName(name);
  const products = itemsLine(items);
  const dyn = {
    customer_name: who || 'Kundin oder Kunde',
    order_id: oneLine(orderId, 40),
    products: oneLine(products, 600) || 'keine Auswahl',
    fulfillment: fulfill === 'delivery' ? 'Hinweis an die Praxisadresse' : 'Besprechung in der Tierarztpraxis',
    clinic_address: oneLine(address, 160),
    summary: oneLine(`${products}. ${howLine(fulfill, address)}`, 900),
  };
  const override = { agent: { language: env('MSD_CALL_LANGUAGE', 'de') } };
  // El primer mensaje solo se pisa si se configura (si no, lo pone el agente
  // con sus variables: así no hay texto fijo en el código).
  const first = env('MSD_CALL_FIRST_MESSAGE');
  if (first) override.agent.first_message = first.replace(/\{\{(\w+)\}\}/g, (_, k) => dyn[k] || '');
  const payload = {
    agent_id: agentId,
    agent_phone_number_id: phoneId,
    to_number: dest.to,
    conversation_initiation_client_data: {
      conversation_config_override: override,
      dynamic_variables: dyn,
    },
  };
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      console.error('[msd call]', provider, res.status, upstreamDetail(data));
      return fail(502, 'elevenlabs-error', `ElevenLabs hat den Anruf abgelehnt (HTTP ${res.status}).`, upstreamDetail(data));
    }
    called.set(dest.to, Date.now());
    return { ok: true, to: dest.to, conversationId: data.conversation_id || null, callId: data.callSid || data.sip_call_id || null };
  } catch (e) {
    console.error('[msd call]', e && e.message);
    return fail(502, 'network', 'ElevenLabs nicht erreichbar.', String(e && e.message).slice(0, 200));
  }
}

function newOrderId() {
  return 'MSD-' + String(Date.now()).slice(-6);
}

module.exports = {
  itemsFrom, itemsLine, e164, allowed, allowlistOpen, waText,
  sendWhatsApp, placeAdvisorCall, newOrderId, setFetch, resetLimits,
};
