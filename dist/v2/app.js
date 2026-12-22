// MSD demo, clean page. LOVI (the model at Anam) is the only voice. This page
// shows the products, keeps the selection and the close, runs her tools, and
// tells her the one thing to do next. It never speaks.
import { copy } from '../js/locale.js?v=66';
import { Store } from '../js/store.js?v=66';
import { Lovi, sessionToken } from './lovi.js?v=2';
import { Visit, WAIT } from './visit.js?v=5';

const cfg = window.LOVI_CONFIG || {};
const BUILD = String(window.LOVI_BUILD || '');
const HELLO_KEY = 'msd-hello';
const HELLO_KEPT = 4;

const $ = (id) => document.getElementById(id);
const el = {
  video: $('anamVideo'), poster: $('avatarPoster'), gate: $('soundGate'), again: $('callAgain'),
  retry: $('anamRetry'), retryBtn: $('anamRetryBtn'), dot: $('statusDot'), status: $('statusText'),
  caption: $('caption'), captionEs: $('captionEs'), userMsg: $('userMsg'), userEs: $('userEs'), chips: $('chips'), composer: $('composer'), input: $('composerInput'),
  controls: $('controls'), mic: $('ctrlMic'), restart: $('ctrlRestart'), end: $('ctrlEnd'),
  checkoutBtn: $('checkoutBtn'), form: $('checkoutForm'),
};

const store = new Store();
const visit = new Visit({
  products: store.products,
  bag: {
    get: (id) => (store.cart.get(id) || {}).qty || 0,
    set: (id, qty) => {
      const cur = (store.cart.get(id) || {}).qty || 0;
      if (qty <= 0) {
        if (cur) store.removeFromCart(id);
        return;
      }
      if (cur === qty) return;
      if (cur) store.removeFromCart(id);
      store.addToCart(id, { qty, silent: true });
    },
  },
});

let lovi = null;
let muted = false;
let hello = '';
let placing = null;
let undelivered = '';
let thanksPending = false;
let callTimer = 0;
const REPLY_WAIT_MS = 7000;
const HOLD_MS = 15000;
const ASKED_WAIT_MS = 2500;
const ANSWERED = Symbol('answered');
const PLACING_MIN_MS = 1200;
const THANKS_CALL_MS = 0;
const NOTE_NO_ANSWER = '(The customer has not answered. Ask once more, briefly, in different German words. One question.)';
const NOTE_REPLY = '(The customer is waiting for your answer to what they just said. Answer now, in German.)';
const IDLE_MS = { default: [15000, 30000], address: [25000, 45000], phone: [25000, 45000] };

let lastUserAt = 0;
let lastUserText = '';
let lastAnswerAt = 0;
let lastAskAt = 0;
let lastCueAt = 0;
let lastNoteAt = 0;
let pendingTurnAt = 0;
let sendingAt = 0;
let resultAt = 0;
let toldAt = 0;
let nudges = 0;
let unanswered = 0;
const waitingForCustomer = new Set();

function show(node, text) {
  if (!node) return;
  node.textContent = text || '';
  node.classList.toggle('show', !!text);
}

const esWait = new Map();
const esSeq = new Map();
const esSrc = new Map();
function showEs(node, text) {
  if (!node) return;
  node.textContent = text || '';
  node.hidden = !text;
}
function subtitle(node, text) {
  const seq = (esSeq.get(node) || 0) + 1;
  esSeq.set(node, seq);
  clearTimeout(esWait.get(node));
  const prev = esSrc.get(node) || '';
  esSrc.set(node, text || '');
  if (!text) { showEs(node, ''); return; }
  if (!prev || !text.startsWith(prev)) showEs(node, '');
  const wait = /[.!?…]$/.test(text) ? 80 : 280;
  esWait.set(node, setTimeout(async () => {
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json().catch(() => ({}));
      if (esSeq.get(node) !== seq) return;
      showEs(node, data && data.ok ? data.es : '');
    } catch (e) {
      if (esSeq.get(node) === seq) showEs(node, '');
    }
  }, 280));
}

let spotlightTimer = 0;
function spotlight(id) {
  if (!id) return;
  store.focusProduct(id);
  clearTimeout(spotlightTimer);
  spotlightTimer = setTimeout(() => {
    if (store._focusedId === id) store.clearFocus();
  }, 2200);
}
function releaseSpotlight() {
  clearTimeout(spotlightTimer);
  store.clearFocus();
}

function suggestionChips() {
  const step = visit.step();
  if (step === 'done') return copy.chipsRestart;
  if (step === 'way') return copy.chipsFulfill;
  if (step === 'addressConfirm' || step === 'phoneConfirm') return copy.chipsVerify;
  if (step === 'whatsapp') return copy.chipsWhatsApp;
  if (step === 'confirm') return copy.chipsConfirm;
  if (step === 'address' || step === 'phone') return [];
  if (visit.offered && !visit.bag.get(visit.offered)) return copy.chipsWant;
  if (!visit.count()) return copy.chipsNeed;
  return copy.chipsExtra;
}

function paintChips() {
  const box = el.chips;
  if (!box) return;
  const chips = suggestionChips();
  box.replaceChildren();
  for (const label of chips) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = label;
    b.addEventListener('click', () => onChip(label));
    box.appendChild(b);
  }
}

async function onChip(label) {
  show(el.userMsg, label);
  subtitle(el.userEs, label);
  const handled = await chipAction(label);
  renderClose();
  if (handled === 'silent' || !lovi) return;
  if (handled) note(`(${handled})`);
  else {
    lastUserText = label;
    visit.heard(label);
    lastUserAt = pendingTurnAt = Date.now();
    lovi.send(label);
  }
}

async function chipAction(label) {
  if (label === 'Nochmal von vorn') { restart(); return 'silent'; }
  if (label === 'Ja, dazu' || label === 'Nur eins' || label === 'Zwei Packungen') {
    if (!visit.offered) return null;
    visit._heard = true;
    return visit.setSelection([{ id: visit.offered, qty: label === 'Zwei Packungen' ? 2 : 1 }]);
  }
  if (label === 'Das reicht') return visit.beginClose();
  if (label === 'An die Praxisadresse') { visit._heard = true; return visit.checkout({ way: 'address' }); }
  if (label === 'In der Tierarztpraxis') { visit._heard = true; return visit.checkout({ way: 'praxis' }); }
  if (label === 'Ja, das stimmt') {
    visit._heard = true;
    visit.heard(label);
    return visit._result('Saved.', true);
  }
  if (label === 'Nein, ich wiederhole') {
    visit._heard = true;
    if (visit.step() === 'phoneConfirm') {
      visit.phone = null;
      visit._phoneDraft = '';
      visit.phoneConfirmed = false;
    } else {
      visit.addressConfirmed = false;
      visit.address = { street: '', number: '', city: '' };
      visit.askedNumber = false;
    }
    return visit._result('They said that is wrong. Ask only for it again.', true);
  }
  if (label === 'Ja, per WhatsApp') { visit._heard = true; return visit.checkout({ whatsapp: true }); }
  if (label === 'Nein, danke' && visit.step() === 'whatsapp') { visit._heard = true; return visit.checkout({ whatsapp: false }); }
  if (label === 'Auswahl bestätigen') {
    visit._heard = true;
    visit._placeYes = true;
    visit.lastAnswer = 'yes';
    if (visit.step() !== 'confirm') return visit._result('They want to confirm, but something is still missing.', false);
    return await tools.place_note();
  }
  if (label === 'Daten ändern') return visit.changeClose();
  return null;
}

function setStatus(mode, text) {
  if (el.dot) el.dot.dataset.mode = mode || '';
  if (text && el.status) el.status.textContent = text;
}

function helloProduct() {
  const ids = [...store.products.keys()];
  if (!ids.length) return '';
  let recent = [];
  try {
    const kept = JSON.parse(localStorage.getItem(HELLO_KEY) || '[]');
    if (Array.isArray(kept)) recent = kept.filter((id) => ids.includes(id));
  } catch (e) { recent = []; }
  recent = recent.slice(-Math.min(HELLO_KEPT, Math.max(0, ids.length - 1)));
  const pool = ids.filter((id) => !recent.includes(id));
  const id = (pool.length ? pool : ids)[Math.floor(Math.random() * (pool.length || ids.length))];
  try { localStorage.setItem(HELLO_KEY, JSON.stringify([...recent, id])); } catch (e) { /* private mode */ }
  return id;
}

function helloNote(id) {
  const p = store.products.get(id);
  const now = new Date();
  const hour = now.getHours();
  const part = hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 15 ? 'midday' : hour < 20 ? 'afternoon' : 'evening';
  const moment = `${now.toLocaleDateString('de-DE', { weekday: 'long' })} ${part}`;
  const about = p
    ? `The product on screen is ${p.name} (id ${id}). What it is, and no dose: ${p.blurb || p.badge || ''}.`
    : 'No product is on screen yet.';
  return `(The customer has just walked in. It is ${moment}. ${about} Say hello in German, one short sentence about that product for a dog, with no dose and no price. Then introduce yourself: you are LOVI, and you ask their name. Their name is the only question and the last thing you say. In your own words, different every call. Do not mention the day or this note.)`;
}

const FRESH_KEY = 'msd-fresh';
function freshen(build) {
  let tried = '';
  try { tried = sessionStorage.getItem(FRESH_KEY) || ''; } catch (e) { tried = ''; }
  if (!build || tried === String(build)) return false;
  try { sessionStorage.setItem(FRESH_KEY, String(build)); } catch (e) { return false; }
  const url = new URL(location.href);
  url.searchParams.set('b', String(build));
  location.replace(url);
  return true;
}
async function checkFresh() {
  if (lovi || document.visibilityState !== 'visible') return;
  try {
    const res = await fetch(location.pathname, { cache: 'no-store' });
    const found = res.ok && (await res.text()).match(/LOVI_BUILD = '([^']+)'/);
    if (found && found[1] !== BUILD && !lovi) freshen(found[1]);
  } catch (e) { /* the server still refuses a page that is behind */ }
}
document.addEventListener('visibilitychange', checkFresh);
window.addEventListener('pageshow', (e) => { if (e.persisted) checkFresh(); });
setInterval(checkFresh, 5 * 60 * 1000);

function renderClose() {
  const showForm = visit.started || !!visit.noteId;
  if (el.form) el.form.hidden = !showForm;
  if (el.checkoutBtn) {
    el.checkoutBtn.disabled = !visit.count() || !!visit.noteId;
    el.checkoutBtn.textContent = visit.noteId ? 'Notiz bereit' : 'Auswahl abschließen';
  }
  const put = (id, text) => { const n = $(id); if (n) n.textContent = text || '—'; };
  put('ckName', visit.name);
  put('ckFulfill', visit.way === 'address' ? 'An die Praxisadresse' : (visit.way === 'praxis' ? 'In der Tierarztpraxis' : ''));
  put('ckPhone', visit.phone ? visit.phone.display : '');
  put('ckAddr', visit.addressLine());
  const addrRow = $('ckAddrRow');
  if (addrRow) addrRow.hidden = visit.way !== 'address';
  put('ckPay', visit.noteId ? 'Der Tierarzt entscheidet' : '');
  const orderRow = $('ckOrderRow');
  if (orderRow) orderRow.hidden = !visit.noteId;
  put('ckOrder', visit.noteId);
  const total = $('cartTotal');
  if (total) total.textContent = 'auf Anfrage';
  paintChips();
}

const tools = {
  save_name: ({ name }) => visit.saveName(name),
  show_product: ({ id }) => {
    spotlight(id);
    visit.show(id);
    return '';
  },
  set_selection: ({ items }) => {
    const result = visit.setSelection(items);
    if (visit.offered) spotlight(visit.offered);
    else releaseSpotlight();
    renderClose();
    return result;
  },
  checkout: async (args) => {
    const step = visit.step();
    let result = await held(visit.checkout(args || {}));
    if (result === ANSWERED) result = visit.step() !== step ? visit.checkout(args || {}) : visit.again();
    if (visit.started) releaseSpotlight();
    renderClose();
    return result;
  },
  place_note: async () => {
    if (placing || undelivered) return shopAnswer();
    const no = visit.notReady();
    // No esperar dentro de la herramienta: si ella habla, Anam la corta y la nota no se guarda.
    if (no) return no;
    if (!placing) placing = sendNote(lovi);
    sendingAt = Date.now();
    renderClose();
    return visit.sending();
  },
};

async function sendNote(session) {
  let result = 'NOT SAVED: the server did not answer. NEXT: Apologise in a few German words and ask if you should try again.';
  try {
    const [res] = await Promise.all([fetch('/api/place-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(visit.payload()),
    }), new Promise((done) => setTimeout(done, PLACING_MIN_MS))]);
    const data = await res.json().catch(() => ({}));
    if (lovi !== session) return;
    if (res.ok && data.ok && data.orderId) {
      result = visit.placed(data.orderId, !!data.whatsapp);
      thanksPending = !!visit.phone;
    } else console.error('[note]', res.status, data && data.error ? data.error.code : '');
  } catch (e) {
    console.error('[note]', e && e.message);
  }
  if (lovi !== session) return;
  if (!visit.noteId) placing = null;
  undelivered = result;
  resultAt = Date.now();
  renderClose();
}

async function shopAnswer() {
  if (placing) await placing;
  const result = undelivered || visit.notReady();
  undelivered = '';
  if (visit.noteId && !toldAt) toldAt = Date.now();
  return result;
}

function customerTurn(ms) {
  return new Promise((resolve) => {
    const done = (text) => { clearTimeout(timer); waitingForCustomer.delete(done); resolve(text); };
    const timer = setTimeout(() => done(''), ms);
    waitingForCustomer.add(done);
  });
}

async function askedSince(t, ms) {
  const until = Date.now() + ms;
  while (lastAskAt <= t) {
    if (Date.now() >= until) return false;
    await new Promise((done) => setTimeout(done, 150));
  }
  return true;
}

async function held(result) {
  if (!String(result).includes(WAIT)) return result;
  if (!visit.moreComing && !(await askedSince(lastCueAt, ASKED_WAIT_MS))) return visit.again();
  if (await customerTurn(HOLD_MS)) return ANSWERED;
  nudges += 1;
  lastNoteAt = Date.now();
  return NOTE_NO_ANSWER;
}

function note(text) {
  lastNoteAt = Date.now();
  if (lovi) lovi.send(text);
}

async function onStrayCall(name, args) {
  const session = lovi;
  let result = '';
  try { if (tools[name]) result = await tools[name](args); } catch (e) { console.warn('[stray]', e); }
  if (!session || lovi !== session) return;
  result = String(result || '') || visit.again();
  if (result.includes('NEXT:')) lastCueAt = Date.now();
  note(result.startsWith('(') ? result : `(${result})`);
}

function onSpeaking(text) {
  show(el.caption, text);
  subtitle(el.captionEs, text);
  lastAnswerAt = Date.now();
  if (text.includes('?') || text.split(/\s+/).length >= 4) lastAskAt = lastAnswerAt;
}

function onUserTurn(text) {
  if (!text || text.startsWith('(')) return;
  show(el.userMsg, text);
  subtitle(el.userEs, text);
  lastUserText = text;
  visit.heard(text);
  renderClose();
  if (visit.step() === 'confirm' && visit._placeYes && !visit.noteId && !placing) tools.place_note();
  lastUserAt = pendingTurnAt = Date.now();
  nudges = 0;
  unanswered = 0;
  for (const done of [...waitingForCustomer]) done(text);
}

function advisorBody() {
  const body = visit.payload();
  return JSON.stringify({
    reason: 'thanks',
    demo: 'msd',
    phone: body.customer.phone,
    name: body.customer.name,
    orderId: visit.noteId,
    items: body.items,
    fulfill: body.customer.fulfill,
    address: body.customer.address,
  });
}

function sendAdvisorCall(beacon) {
  if (!thanksPending || !visit.phone) return;
  thanksPending = false;
  clearTimeout(callTimer);
  const go = () => {
    const body = advisorBody();
    if (beacon && navigator.sendBeacon) {
      navigator.sendBeacon('/api/advisor-call', new Blob([body], { type: 'application/json' }));
      return;
    }
    fetch('/api/advisor-call', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
      .catch((e) => console.warn('[advisor]', e && e.message));
  };
  if (beacon) { go(); return; }
  callTimer = setTimeout(go, THANKS_CALL_MS);
}

async function hangUp(text) {
  const live = lovi;
  lovi = null;
  for (const done of [...waitingForCustomer]) done('');
  if (live) await live.stop();
  el.video.classList.remove('live');
  el.poster.classList.remove('hidden');
  el.controls.hidden = true;
  el.again.hidden = false;
  subtitle(el.captionEs, '');
  subtitle(el.userEs, '');
  setStatus('', text || 'Gespräch beendet');
}

function finishWhenQuiet(now, quiet) {
  const saidGoodbye = lovi.lastLoudAt > toldAt + 500 && quiet > 2500;
  if (!saidGoodbye && now - toldAt < 40000) return;
  sendAdvisorCall(false);
  hangUp('Gespräch beendet');
}

function tick() {
  if (!lovi || !lovi.live) return;
  const now = Date.now();
  const quiet = lovi.quietMs();
  setStatus(quiet < 400 ? 'speaking' : (lovi.userSpeaking ? 'listening' : 'live'),
    quiet < 400 ? 'LOVI spricht…' : 'Live · einfach sprechen');
  if (undelivered) {
    const said = lovi.lastLoudAt > sendingAt + 300 && quiet > 1000;
    if (lovi.userSpeaking || lovi.toolsRunning || !(said || now - resultAt > 3500)) return;
    const result = undelivered;
    undelivered = '';
    if (visit.noteId) toldAt = now;
    note(`(${result})`);
    return;
  }
  if (visit.noteId && toldAt) { finishWhenQuiet(now, quiet); return; }
  if (placing) return;
  if (lovi.userSpeaking || lovi.toolsRunning || quiet < 1500) return;
  if (pendingTurnAt) {
    if (lastAnswerAt > pendingTurnAt || visit.moreComing) pendingTurnAt = 0;
    else {
      if (now - Math.max(pendingTurnAt, lastNoteAt) > REPLY_WAIT_MS && unanswered < 2) {
        unanswered += 1;
        if (visit.behind()) lastCueAt = now;
        note(visit.behind() ? `(${visit.caughtUp()})` : (lastAnswerAt ? NOTE_REPLY : hello));
      }
      return;
    }
  }
  if (visit.behind()) {
    lastCueAt = now;
    note(`(${visit.caughtUp()})`);
    renderClose();
    return;
  }
  const waits = IDLE_MS[visit.step()] || IDLE_MS.default;
  const since = now - Math.max(lovi.lastLoudAt, lastUserAt, lastNoteAt);
  if (nudges < waits.length && since > waits[nudges]) { nudges += 1; note(NOTE_NO_ANSWER); }
}

const persona = () => ({ ...(cfg.anam || {}), name: 'LOVI', demo: 'msd', languageCode: 'de', brain: 'v2', build: BUILD });
const newLabel = () => 'msd_' + Math.random().toString(36).slice(2, 12);

const WARM_MS = 45000;
let warm = null;
function warmUp() {
  if (lovi || (warm && Date.now() - warm.at < WARM_MS)) return;
  const label = newLabel();
  const mine = { at: Date.now(), label, token: null };
  mine.token = sessionToken(persona(), label).catch((e) => {
    if (warm === mine) warm = null;
    if (e && e.build) freshen(e.build);
    return null;
  });
  warm = mine;
}

async function start() {
  el.gate.classList.add('fade');
  el.again.hidden = true;
  el.retry.hidden = true;
  setStatus('', 'Einen Moment…');
  lastUserAt = pendingTurnAt = lastAnswerAt = lastAskAt = lastCueAt = lastNoteAt = sendingAt = resultAt = toldAt = 0;
  placing = null;
  undelivered = '';
  nudges = unanswered = 0;
  const session = new Lovi({
    videoId: 'anamVideo',
    persona: persona(),
    tools,
    on: {
      speaking: onSpeaking,
      userTurn: onUserTurn,
      strayCall: onStrayCall,
      result: (name, text) => { if (String(text).includes('NEXT:')) lastCueAt = Date.now(); },
      status: (state) => {
        if (state === 'no-mic') setStatus('', 'Mikro erlauben');
        if (state === 'closed' && lovi === session) hangUp(visit.noteId ? 'Gespräch beendet' : 'Gespräch beendet');
      },
    },
  });
  lovi = session;
  try {
    const ready = warm && Date.now() - warm.at < WARM_MS ? warm : null;
    warm = null;
    await session.start(ready ? ready.label : newLabel(), ready ? await ready.token : null);
  } catch (e) {
    console.error('[lovi] start', e && e.message);
    lovi = null;
    if (e && e.build && freshen(e.build)) return;
    el.retry.hidden = false;
    setStatus('', 'LOVI konnte nicht starten. Bitte erneut versuchen.');
    return;
  }
  el.video.classList.add('live');
  el.poster.classList.add('hidden');
  el.controls.hidden = false;
  muted = false;
  if (el.mic) el.mic.classList.remove('muted');
  const id = helloProduct();
  if (id) spotlight(id);
  hello = helloNote(id);
  pendingTurnAt = lastNoteAt = Date.now();
  session.open(hello);
}

async function restart() {
  sendAdvisorCall(true);
  await hangUp('Einen Moment…');
  store.reset();
  visit.reset();
  show(el.caption, '');
  show(el.userMsg, '');
  subtitle(el.captionEs, '');
  subtitle(el.userEs, '');
  renderClose();
  start();
}

async function main() {
  window.__v2 = { visit, get lovi() { return lovi; } };
  await store.load();
  renderClose();
  store.onUserCartChange = (kind, id) => {
    if (kind === 'add' && !visit.bag.get(id)) visit.bag.set(id, 1);
    if (kind === 'remove') visit.bag.set(id, 0);
    releaseSpotlight();
    renderClose();
    if (lovi) lovi.context(`The customer changed the selection on the screen. Noted now: ${visit.names() || 'nothing'}.`);
  };
  for (const button of [el.gate, el.retryBtn, el.again, el.restart]) {
    if (!button) continue;
    for (const reach of ['pointerenter', 'pointermove', 'pointerdown']) button.addEventListener(reach, warmUp, { passive: true });
  }
  el.gate.addEventListener('click', start);
  el.retryBtn.addEventListener('click', start);
  el.again.addEventListener('click', restart);
  if (el.restart) el.restart.addEventListener('click', restart);
  if (el.end) el.end.addEventListener('click', () => { sendAdvisorCall(true); hangUp(); });
  if (el.mic) el.mic.addEventListener('click', () => {
    muted = !muted;
    el.mic.classList.toggle('muted', muted);
    if (lovi) lovi.mute(muted);
  });
  if (el.checkoutBtn) el.checkoutBtn.addEventListener('click', () => {
    if (!visit.count() || visit.noteId) return;
    releaseSpotlight();
    const result = visit.beginClose();
    renderClose();
    if (lovi && result) note(`(${result})`);
  });
  if (el.composer) el.composer.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const text = el.input.value.trim();
    if (!text || !lovi) return;
    el.input.value = '';
    onUserTurn(text);
    lovi.send(text);
  });
  window.addEventListener('pagehide', () => sendAdvisorCall(true));
  setInterval(tick, 500);
  setStatus('', 'Tippen und sprechen');
}

main();
