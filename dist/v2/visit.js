// The selection and the close. There is no step variable: step() is read from
// the data every time, so they can give things in any order and a repeated
// call changes nothing. Every tool result ends with NEXT:.
//
// Nothing in here is said aloud. The lines are instructions for the model.

import { cleanNameCandidate, explicitNameCorrection } from '../js/name-de.js';

export const WAIT = 'The customer has not answered yet: wait for them.';

const ONES = {
  null: '0', zero: '0', oh: '0', o: '0',
  eins: '1', ein: '1', eine: '1', uno: '1', una: '1', one: '1',
  zwei: '2', zwo: '2', dos: '2', two: '2',
  drei: '3', tres: '3', three: '3',
  vier: '4', cuatro: '4', four: '4',
  fuenf: '5', funf: '5', cinco: '5', five: '5',
  sechs: '6', seis: '6', six: '6',
  sieben: '7', siete: '7', seven: '7',
  acht: '8', ocho: '8', eight: '8',
  neun: '9', nueve: '9', nine: '9',
};
const TEENS = {
  zehn: '10', diez: '10', ten: '10',
  elf: '11', once: '11', eleven: '11',
  zwoelf: '12', zwolf: '12', doce: '12', twelve: '12',
  dreizehn: '13', trece: '13', thirteen: '13',
  vierzehn: '14', catorce: '14', fourteen: '14',
  fuenfzehn: '15', funfzehn: '15', quince: '15', fifteen: '15',
  sechzehn: '16', dieciseis: '16', sixteen: '16',
  siebzehn: '17', diecisiete: '17', seventeen: '17',
  achtzehn: '18', dieciocho: '18', eighteen: '18',
  neunzehn: '19', diecinueve: '19', nineteen: '19',
};
const TENS = {
  zwanzig: 20, veinte: 20, twenty: 20,
  dreissig: 30, treinta: 30, thirty: 30,
  vierzig: 40, cuarenta: 40, forty: 40,
  fuenfzig: 50, funfzig: 50, cincuenta: 50, fifty: 50,
  sechzig: 60, sesenta: 60, sixty: 60,
  siebzig: 70, setenta: 70, seventy: 70,
  achtzig: 80, ochenta: 80, eighty: 80,
  neunzig: 90, noventa: 90, ninety: 90,
};

export function fold(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
}

function wordsOf(text) {
  return fold(text).split(/[^a-z0-9+]+/).filter(Boolean);
}

// Digits they actually said, in German, Spanish or English, digit by digit
// or in pairs. Nothing is added and nothing is required to be a certain length.
export function digitsFrom(text) {
  const words = wordsOf(text);
  let digits = '';
  for (let i = 0; i < words.length;) {
    const w = words[i];
    if (/^\d+$/.test(w)) { digits += w; i += 1; continue; }
    if (TEENS[w]) { digits += TEENS[w]; i += 1; continue; }
    if (ONES[w] && words[i + 1] === 'und' && TENS[words[i + 2]]) {
      digits += String(TENS[words[i + 2]] + Number(ONES[w]));
      i += 3;
      continue;
    }
    const compound = w.match(/^([a-z]+)und([a-z]+)$/);
    if (compound && ONES[compound[1]] && TENS[compound[2]]) {
      digits += String(TENS[compound[2]] + Number(ONES[compound[1]]));
      i += 1;
      continue;
    }
    if (TENS[w]) { digits += String(TENS[w]); i += 1; continue; }
    if (ONES[w]) { digits += ONES[w]; i += 1; continue; }
    i += 1;
  }
  return digits;
}

export function countryCc(text) {
  const f = fold(text);
  if (/\+34\b/.test(String(text)) || /\b(spanien|espana|spain)\b/.test(f)) return '34';
  if (/\+43\b/.test(String(text)) || /\b(osterreich|austria)\b/.test(f)) return '43';
  if (/\+41\b/.test(String(text)) || /\b(schweiz|switzerland|suiza)\b/.test(f)) return '41';
  if (/\+49\b/.test(String(text)) || /\b(deutschland|germany|alemania)\b/.test(f)) return '49';
  return '';
}

export function isYes(text) {
  const s = fold(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return false;
  if (/\b(nein|nee|nope)\b/.test(s) || (/\bno\b/.test(s) && !/\bno problem\b/.test(s))) return false;
  return /^(ja|jaa|genau|klar|stimmt|richtig|passt|gerne|ok|okay|gut|si|yes|yeah|yep)( bitte| danke| genau| das stimmt| das ist richtig)?$/.test(s);
}

export function isNo(text) {
  const s = fold(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return false;
  return /^(nein|nee|no|nope)( danke)?$/.test(s) || /\b(stimmt nicht|nicht richtig|falsch)\b/.test(s);
}

function pretty(cc, national) {
  const body = String(national || '').replace(/(\d{3})(?=\d)/g, '$1 ').trim();
  return `+${cc} ${body}`.trim();
}

export function ownNote(text) {
  return String(text || '').search(/[\[(]\s*(?:The|NOTE|NEXT|Note|Screen)\b|\bNEXT:/);
}

const CHECKOUT_KEYS = new Set(['name', 'way', 'street', 'house_number', 'city', 'address_confirmed', 'phone', 'phone_confirmed', 'whatsapp']);

export function spokenCall(text) {
  const t = String(text || '').trim();
  if (!t.startsWith('{')) return null;
  let depth = 0;
  let inString = false;
  let end = -1;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inString) {
      if (c === '\\') i += 1;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{') depth += 1;
    else if (c === '}') { depth -= 1; if (!depth) { end = i; break; } }
  }
  if (end < 0) return null;
  let args;
  try { args = JSON.parse(t.slice(0, end + 1)); } catch (e) { return { tool: '', args: {} }; }
  if (!args || typeof args !== 'object' || Array.isArray(args)) return { tool: '', args: {} };
  const keys = Object.keys(args);
  let tool = '';
  if (Array.isArray(args.items)) tool = 'set_selection';
  else if (keys.length === 1 && keys[0] === 'id') tool = 'show_product';
  else if (keys.length === 1 && keys[0] === 'name') tool = 'save_name';
  else if (keys.some((k) => CHECKOUT_KEYS.has(k))) tool = 'checkout';
  return { tool, args };
}

export class Visit {
  constructor({ products, bag }) {
    this.products = products;
    this.bag = bag;
    this.reset();
  }

  reset() {
    this.name = '';
    this.started = false;
    this.way = '';
    this.address = { street: '', number: '', city: '' };
    this.askedNumber = false;
    this.addressConfirmed = false;
    this.phone = null;
    this.phoneCc = '49';
    this._phoneDraft = '';
    this.phoneConfirmed = false;
    this.whatsapp = null;
    this.noteId = '';
    this.offered = '';
    this.offers = 0;
    this.lastAnswer = '';
    this.moreComing = false;
    this._heard = false;
    this._cueStep = '';
    this._placeYes = false;
  }

  count() {
    let n = 0;
    for (const [, p] of this.products) n += this.bag.get(p.id) || 0;
    return n;
  }

  names() {
    const out = [];
    for (const [, p] of this.products) {
      const q = this.bag.get(p.id) || 0;
      if (q > 0) out.push(q > 1 ? `${q} packs of ${p.name}` : p.name);
    }
    return out.join(', ');
  }

  addressLine() {
    const a = this.address;
    return [a.street, a.number, a.city].filter(Boolean).join(', ');
  }

  step() {
    if (this.noteId) return 'done';
    if (!this.started) return 'shop';
    if (!this.way) return 'way';
    if (this.way === 'address') {
      const a = this.address;
      if (!a.street || !a.city || (!a.number && !this.askedNumber)) return 'address';
      if (!this.addressConfirmed) return 'addressConfirm';
    }
    if (this.whatsapp === null) return 'whatsapp';
    if (!this.phone) return 'phone';
    if (!this.phoneConfirmed) return 'phoneConfirm';
    return 'confirm';
  }

  cue() {
    const a = this.address;
    switch (this.step()) {
      case 'shop': {
        const shown = this.products.get(this.offered);
        const noted = this.names();
        const head = noted
          ? `In a few words, with no price and no dose, say what is now noted (${noted}). One remark of your own from the catalog, then `
          : 'Ask what it is about for the dog. ';
        if (shown && !this.bag.get(shown.id)) {
          return `${head}ask if they want ${shown.name} noted too. It is the product on the screen: "ja", "das" or a number means set_selection for it. One question. The vet decides any dose.`;
        }
        if (this.offers >= 2 || !noted) {
          return noted
            ? `${head}ask if that is everything for the vet. One question.`
            : 'Ask what it is about for the dog: worms, ticks, a vaccination, itching, the ear or the heart. One question.';
        }
        return `${head}ask if that is everything for the vet. One question. Do not offer a third product.`;
      }
      case 'way':
        return 'Ask one question: should the note go to the practice address, or will they sort it out at the practice? No dose and no price.';
      case 'address':
        if (!a.street && !a.city) return 'Ask for the practice address: street, number and town. One question.';
        if (!a.street) return 'Ask only for the street and number.';
        if (!a.city) return 'Ask only for the town.';
        return 'Ask only for the building number. If they say there is none, call checkout with house_number "none".';
      case 'addressConfirm':
        return `Read this address back once and ask if it is right: "${this.addressLine()}". Then wait. If they say yes, call checkout with address_confirmed true. If they correct it, call checkout with the corrected parts.`;
      case 'phone':
        return this.whatsapp
          ? `Ask what their mobile number is, so the overview can go by WhatsApp and an advisor can call. Ask for the number itself. Do not say how many digits it should have, and never say a number they have not said. The country code stays +${this.phoneCc} unless they name another country.`
          : `Ask what their mobile number is, so an advisor can call. Ask for the number itself. Do not say how many digits it should have, and never say a number they have not said. The country code stays +${this.phoneCc} unless they name another country.`;
      case 'phoneConfirm':
        return `Read the number back once, exactly as "${this.phone.display}", and ask if it is right. Then wait. If they say yes, call checkout with phone_confirmed true. If they correct it, call checkout with phone. If they only say it is wrong, call checkout with phone_confirmed false and do not read this number again.`;
      case 'whatsapp':
        return 'Ask, in one short question, whether they want the overview on WhatsApp. Ask this before the mobile number. An advisor calls either way. Then wait.';
      case 'confirm': {
        const where = this.way === 'address' ? `the note goes to ${this.addressLine()}` : 'they sort it out at the practice';
        const wa = this.whatsapp ? ' The overview goes to WhatsApp.' : ' No WhatsApp.';
        return `The note is ready: ${this.names() || 'the selection'}. ${where}.${wa} Tell them that in one go${this.name ? `, to ${this.name} by name` : ''}, and ask if you should save it. After their yes, call place_note. No price and no dose.`;
      }
      default:
        return `Thank them${this.name ? ' by name' : ''}. Tell them the selection is noted for the vet${this.whatsapp && this.whatsappSent ? ', that the overview is going to WhatsApp' : ''}, and that an advisor will call. Say the vet decides what the dog gets. Say goodbye in your own words. Do not say the note number. Then say nothing more.`;
    }
  }

  behind() {
    return this.started && !this.noteId && !!this._cueStep && this.step() !== this._cueStep;
  }

  caughtUp() {
    return this._result('The screen saved their answer.', true);
  }

  again() { return this._result('Nothing new was saved.', false); }

  heard(text) {
    const said = String(text || '').trim();
    if (!said || said.startsWith('(')) return;
    this._heard = true;
    this.moreComing = false;
    const fix = this.name && explicitNameCorrection(said, this.name);
    if (fix) this.name = fix;
    const step = this.step();
    if (isNo(said) && !isYes(said)) {
      this.lastAnswer = 'no';
      if (step === 'phoneConfirm') { this.phone = null; this._phoneDraft = ''; this.phoneConfirmed = false; }
      if (step === 'addressConfirm') {
        this.addressConfirmed = false;
        this.address = { street: '', number: '', city: '' };
        this.askedNumber = false;
      }
      if (step === 'whatsapp') this.whatsapp = false;
      return;
    }
    if (isYes(said)) {
      this.lastAnswer = 'yes';
      if (step === 'addressConfirm') this.addressConfirmed = true;
      if (step === 'phoneConfirm' && this.phone) this.phoneConfirmed = true;
      if (step === 'whatsapp') this.whatsapp = true;
      if (step === 'confirm') this._placeYes = true;
    }
  }

  _result(head, changed) {
    const step = this.step();
    const cue = this.cue();
    if (changed || step !== this._cueStep) this._heard = false;
    this._cueStep = step;
    return `${head} NEXT: ${cue}`;
  }

  _needsTheirWords(args) {
    if (this._heard) return false;
    if (!this.started) return true;
    if (this._cueStep && this.step() === this._cueStep) {
      const keys = Object.keys(args || {}).filter((k) => args[k] != null && args[k] !== '');
      return keys.length > 0;
    }
    return false;
  }

  changeClose() {
    this.started = true;
    this.way = '';
    this.address = { street: '', number: '', city: '' };
    this.askedNumber = false;
    this.addressConfirmed = false;
    this.phone = null;
    this._phoneDraft = '';
    this.phoneConfirmed = false;
    this.whatsapp = null;
    this._placeYes = false;
    this.lastAnswer = '';
    this._heard = true;
    return this._result('They want to change the details. Ask the way again.', true);
  }

  beginClose() {
    if (!this.count()) return 'The selection is empty. NEXT: Ask what it is about for the dog. One question.';
    if (this.noteId) return 'The note is already saved. NEXT: Say goodbye. Do not ask another question.';
    const fresh = !this.started;
    this.started = true;
    this._heard = true;
    return this._result(fresh ? 'The customer asked on the screen to close the selection.' : 'The close is already open.', fresh);
  }

  saveName(name) {
    const clean = cleanNameCandidate(name);
    if (!clean) {
      return 'No name was saved. NEXT: If that was not a name, go on with what they need for the dog and do not ask the name again. If you are still at the hello and they have not said what they need, ask their name once. One question.';
    }
    if (this.name && fold(this.name) !== fold(clean)) {
      return this._result(`The name stays ${this.name}.`, false);
    }
    const changed = this.name !== clean;
    this.name = clean;
    return this._result(changed ? `Name saved: ${clean}.` : `Name already saved: ${clean}.`, changed);
  }

  show(id) {
    if (this.products.has(id)) this.offered = id;
  }

  setSelection(items) {
    const list = Array.isArray(items) ? items : [];
    const noted = [];
    const unknown = [];
    for (const it of list) {
      const id = String(it && it.id || '');
      const p = this.products.get(id);
      if (!p) { unknown.push(id); continue; }
      const qty = Math.max(0, Math.min(6, Math.round(Number(it.qty) || 0)));
      this.bag.set(id, qty);
      if (qty > 0) {
        noted.push(p.name);
        this.offered = '';
      }
    }
    if (!noted.length && unknown.length) {
      return `Unknown product. Use a catalog id. NEXT: Tell them you do not have that and offer the closest product you do have. One question.`;
    }
    const related = this._related(noted);
    if (related) {
      this.offered = related;
      this.offers += 1;
    }
    const head = noted.length
      ? `Noted for the vet: ${this.names() || noted.join(', ')}. Not a sale. No dose.`
      : 'The selection was updated.';
    return this._result(head, true);
  }

  _related(justNoted) {
    if (this.offers >= 2 || !justNoted.length) return '';
    const last = [...this.products.values()].find((p) => p.name === justNoted[justNoted.length - 1]);
    if (!last) return '';
    for (const p of this.products.values()) {
      if (p.id !== last.id && p.type === last.type && !this.bag.get(p.id)) return p.id;
    }
    return '';
  }

  _takePhone(raw) {
    const named = countryCc(raw);
    if (named) this.phoneCc = named;
    const fresh = digitsFrom(raw);
    if (!fresh) return 'none';
    const joined = (this._phoneDraft && fresh.length < 8) ? (this._phoneDraft + fresh).slice(0, 15) : fresh.slice(0, 15);
    if (joined.length < 8) {
      this._phoneDraft = joined;
      this.moreComing = true;
      return 'partial';
    }
    let national = joined;
    if (national.startsWith('00')) national = national.slice(2);
    if (this.phoneCc === '49' && national.startsWith('49') && national.length > 10) national = national.slice(2);
    if (national.startsWith('0')) national = national.slice(1);
    this._phoneDraft = '';
    this.moreComing = false;
    this.phone = { display: pretty(this.phoneCc, national), e164: `+${this.phoneCc}${national}`, national };
    this.phoneConfirmed = false;
    return 'saved';
  }

  _readyForWhatsApp() {
    if (!this.way) return false;
    if (this.way !== 'address') return true;
    const a = this.address;
    return !!(a.street && a.city && (a.number || this.askedNumber) && this.addressConfirmed);
  }

  checkout(args) {
    const a = args || {};
    if (this._needsTheirWords(a)) return `Nothing was saved. ${WAIT}`;
    if (!this.count() && !this.started) {
      return 'The selection is empty, so the close has not started. NEXT: Ask what it is about for the dog. One question.';
    }
    let changed = false;
    if (!this.started) { this.started = true; changed = true; }
    if (a.way === 'address' || a.way === 'praxis') {
      if (this.way !== a.way) { this.way = a.way; this.addressConfirmed = false; changed = true; }
    }
    if (a.street && a.street !== this.address.street) { this.address.street = String(a.street).trim(); this.addressConfirmed = false; changed = true; }
    if (a.house_number != null && String(a.house_number).trim() !== '') {
      const digits = String(a.house_number).replace(/[^\d]/g, '');
      if (digits && digits !== this.address.number) {
        this.address.number = digits;
        this.addressConfirmed = false;
        changed = true;
      } else if (!digits && !this.askedNumber) {
        this.askedNumber = true;
        changed = true;
      }
    }
    if (a.city && a.city !== this.address.city) { this.address.city = String(a.city).trim(); this.addressConfirmed = false; changed = true; }
    if (a.address_confirmed === true && !this.addressConfirmed && this.address.street && this.address.city) {
      this.addressConfirmed = true;
      changed = true;
    }
    let phoneNote = '';
    if (a.phone) {
      const took = this._takePhone(a.phone);
      if (took === 'partial') phoneNote = ' They are still saying the number.';
      else if (took === 'saved') changed = true;
    }
    if (a.phone_confirmed === false && this.phone) {
      this.phone = null;
      this._phoneDraft = '';
      this.phoneConfirmed = false;
      changed = true;
    } else if (a.phone_confirmed === true && this.phone && !this.phoneConfirmed) {
      this.phoneConfirmed = true;
      changed = true;
    }
    if (typeof a.whatsapp === 'boolean' && this.whatsapp !== a.whatsapp && this._readyForWhatsApp()) {
      this.whatsapp = a.whatsapp;
      changed = true;
    }
    if (a.name && !this.name) {
      const clean = cleanNameCandidate(a.name);
      if (clean) { this.name = clean; changed = true; }
    }
    if (phoneNote && this.step() === 'phone') {
      return this._result(`Part of the number is in.${phoneNote} No number is saved yet.`, false)
        .replace(/NEXT:[\s\S]*$/, 'NEXT: They are still saying the number. Make only a small listening sound of your own, one syllable, nothing more, and wait. Do not ask a question and do not say any digits.');
    }
    const where = this.step() === 'phoneConfirm' && this.phone ? ` Number saved as ${this.phone.display}.` : '';
    return this._result(`${changed ? 'Saved.' : 'Nothing new was saved.'}${where}`, changed);
  }

  notReady() {
    if (!this.count()) return 'NOT SAVED: the selection is empty. NEXT: Ask what it is about for the dog.';
    if (this.step() !== 'confirm') return this._result('NOT SAVED: something is missing.', false);
    if (!this._placeYes) return `They have not said yes. ${WAIT}`;
    return '';
  }

  sending() {
    return 'NOT SAVED YET: the note is on its way. There is no number yet. NEXT: Tell them in German you are noting the selection for the vet. No number, no dose, no price, no question, and nothing after that line.';
  }

  placed(id, sent) {
    this.noteId = String(id || '');
    this.whatsappSent = !!sent;
    const missed = this.whatsapp && !this.whatsappSent
      ? ' The WhatsApp did NOT go out. Do not say that it was sent.'
      : '';
    return `NOTE SAVED. The screen has the number.${missed} NEXT: ${this.cue()}`;
  }

  payload() {
    const items = [];
    for (const p of this.products.values()) {
      const qty = this.bag.get(p.id) || 0;
      if (qty > 0) items.push({ id: p.id, qty });
    }
    return {
      demo: 'msd',
      items,
      notifyWhatsApp: !!(this.whatsapp && this.phone),
      customer: {
        name: this.name || '',
        phone: this.phone ? this.phone.e164 : '',
        fulfill: this.way === 'address' ? 'delivery' : 'pickup',
        address: this.way === 'address' ? this.addressLine() : '',
      },
    };
  }
}
