// Cierre de la selección en Netlify. Misma lógica que server.js:
// nota + WhatsApp solo si el cliente lo pidió, y llamada del asesor.
// Sin las claves, msd-notify responde 503 y no escribe a nadie.
'use strict';
const notify = require('../../lib/msd-notify.js');

function ipOf(event) {
  const h = event.headers || {};
  const raw = h['x-nf-client-connection-ip'] || h['x-forwarded-for'] || '';
  return String(raw).split(',')[0].trim();
}
function send(status, obj) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(obj),
  };
}
function bodyOf(event) {
  try { return JSON.parse(event.body || '{}'); } catch (e) { return null; }
}

async function placeOrder(event) {
  const b = bodyOf(event);
  if (!b || b.demo !== 'msd') return send(400, { ok: false, error: { code: 'bad-request', message: 'demo msd erwartet' } });
  const c = b.customer || {};
  const items = notify.itemsFrom(b.items);
  if (!items.length) return send(400, { ok: false, error: { code: 'empty', message: 'Auswahl ist leer' } });
  const orderId = notify.newOrderId();
  const out = { ok: true, orderId, items: items.length, whatsapp: false };
  if (b.notifyWhatsApp && c.phone) {
    const wa = await notify.sendWhatsApp({
      phone: c.phone, name: c.name, items, fulfill: c.fulfill, address: c.address, orderId, ip: ipOf(event),
    });
    out.whatsapp = !!wa.ok;
    if (wa.ok) out.whatsappVia = wa.via;
    else out.whatsappError = Object.assign({ status: wa.status }, wa.error);
  }
  console.log('[msd order]', orderId, 'items', items.length, 'wa', out.whatsapp ? 'ok' : (out.whatsappError ? out.whatsappError.code : 'no'));
  return send(200, out);
}

async function advisorCall(event) {
  const b = bodyOf(event);
  if (!b || b.demo !== 'msd') return send(400, { ok: false, error: { code: 'bad-request', message: 'demo msd erwartet' } });
  const r = await notify.placeAdvisorCall({
    phone: b.phone, name: b.name, items: notify.itemsFrom(b.items),
    fulfill: b.fulfill, address: b.address, orderId: b.orderId, ip: ipOf(event),
  });
  console.log('[msd call]', r.ok ? 'ok' : (r.error && r.error.code));
  return r.ok ? send(200, r) : send(r.status, { ok: false, error: r.error });
}

module.exports = { placeOrder, advisorCall };
