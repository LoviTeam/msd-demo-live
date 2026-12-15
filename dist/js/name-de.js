// name-de.js — ¿lo que dijo es un nombre? Versión alemana (MSD) de
// name-check.js + schaer-name-lock.js de Schär (25-30 nov 2026).
// En Schär "I am cooking spaghetti" acabó como nombre en el WhatsApp
// ("Hi Cooking"). Aquí el caso es "Ich bin unsicher" → "Unsicher".
// El nombre va ahora en el WhatsApp real y en la llamada: mejor sin nombre
// que con uno falso. Sin listas de nombres: solo se descarta lo que no lo es.

function fold(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
}

// Estados, adverbios y relleno que siguen a "ich bin …" y nunca son un nombre.
const NOT_NAME = new Set([
  // estados / adjetivos
  'unsicher', 'sicher', 'neu', 'neugierig', 'mude', 'muede', 'fertig', 'bereit', 'zufrieden', 'unzufrieden',
  'froh', 'gut', 'okay', 'ok', 'krank', 'gesund', 'traurig', 'nervos', 'nervoes', 'besorgt', 'verwirrt',
  'interessiert', 'allein', 'alleine', 'zuruck', 'zurueck', 'weg', 'unterwegs', 'beschaftigt', 'beschaeftigt',
  'schnell', 'langsam', 'spat', 'spaet', 'fruh', 'frueh', 'dran', 'dabei', 'raus', 'drin', 'online',
  'hungrig', 'durstig', 'gestresst', 'genervt', 'uberfordert', 'ueberfordert', 'unentschlossen', 'skeptisch',
  'einverstanden', 'begeistert', 'erkaltet', 'erkaeltet', 'verheiratet', 'ledig', 'jung', 'alt', 'zu', 'so',
  // lugar / tiempo / relleno
  'hier', 'da', 'dort', 'drauen', 'draussen', 'zuhause', 'gerade', 'jetzt', 'noch', 'schon', 'eigentlich',
  'nicht', 'kein', 'keine', 'auch', 'nur', 'mal', 'ja', 'nein', 'nee', 'genau', 'halt', 'eben', 'wieder',
  'immer', 'oft', 'selten', 'sehr', 'ganz', 'total', 'etwas', 'bisschen', 'ein', 'eine', 'einer', 'der',
  'die', 'das', 'dem', 'den', 'mit', 'bei', 'beim', 'im', 'in', 'am', 'an', 'auf', 'aus', 'fur', 'fuer',
  'ich', 'mich', 'mir', 'es', 'sie', 'er', 'wir', 'hallo', 'danke', 'bitte', 'aha', 'hm', 'hmm', 'mhm', 'ah',
  'oh', 'also', 'naja', 'tja', 'gern', 'gerne', 'klar', 'richtig', 'falsch', 'wohl', 'wegen', 'suche',
  'gespannt', 'sauer', 'unterwegs', 'erreichbar', 'unsicherer', 'nicht',
  // roles / contexto de la demo
  'hundebesitzer', 'hundebesitzerin', 'besitzer', 'besitzerin', 'tierarzt', 'tierarztin', 'tieraerztin',
  'kunde', 'kundin', 'hund', 'hunde', 'frauchen', 'herrchen', 'lovi', 'msd', 'zuchter', 'zuechter',
  // español (la STT también acepta es)
  'si', 'vale', 'bueno', 'claro', 'gracias', 'hola', 'perdon',
]);

// Sufijos de adjetivo/participio alemán. "-ig" no (Ludwig, Hedwig).
const ADJ_SUFFIX = /(?:lich|isch|los|bar|sam|haft|ell|iert|ert)$/;

const FRAMES = [
  /(?:^|\b)(?:ich hei(?:ß|ss)e|mein name ist|mein vorname ist|man nennt mich|nennen sie mich|sagen sie)\s+(.+)$/iu,
  /(?:^|\b)ich bin(?: die| der)?\s+(.+)$/iu,
  /(?:^|\b)hier ist\s+(.+)$/iu,
];

// "ich ich heiße" / "Andrés Andrés" / "Maria, Maria": sin palabras repetidas.
export function dedupeWords(text) {
  const out = [];
  for (const w of String(text || '').trim().split(/\s+/).filter(Boolean)) {
    if (out.length && fold(out[out.length - 1]) === fold(w)) continue;
    out.push(w);
  }
  return out.join(' ');
}

function titleWord(w) {
  return w.replace(/^\p{L}/u, (c) => c.toUpperCase());
}

// Un candidato ya separado del marco ("unsicher", "Jana Müller").
export function cleanNameCandidate(raw) {
  let s = dedupeWords(String(raw || '').replace(/[.,;!?…"“”„]+/g, ' ').replace(/\s+/g, ' ').trim());
  if (!s) return null;
  const words = s.split(' ');
  if (words.length > 2) return null;
  if (!words.every((w) => /^[\p{L}][\p{L}'-]{1,24}$/u.test(w))) return null;
  for (const w of words) {
    const f = fold(w);
    if (NOT_NAME.has(f)) return null;
    if (f.length > 4 && ADJ_SUFFIX.test(f)) return null;
    if (/^ge\p{L}{3,}(?:t|en)$/u.test(f) && w === w.toLowerCase()) return null; // gekommen, gefragt
  }
  // Deepgram de escribe los nombres con mayúscula; una sola palabra en
  // minúscula que acaba en -ig/-en/-er suele ser un adjetivo ("ruhig", "müde").
  if (words.length === 1 && words[0] === words[0].toLowerCase() && /(?:ig|en|er)$/.test(fold(words[0]))) return null;
  return words.map(titleWord).join(' ');
}

// Nombre a partir de una frase con marco ("Ich heiße Jana"). Null si no lo es.
export function parseGermanName(text) {
  const t = dedupeWords(String(text || '').replace(/[.!?…]+$/g, '').trim());
  if (!t) return null;
  for (const re of FRAMES) {
    const m = t.match(re);
    if (!m) continue;
    // "Ich heiße Jana und habe einen Hund": el nombre acaba en la coma o en la conjunción.
    const cand = String(m[1]).split(/[,;:]|\s+(?:und|aber|oder|mit|von|aus|ich|habe|hab|mein|meine|wir|weil|denn|also)\b/i)[0];
    return cleanNameCandidate(cand);
  }
  return null;
}

// Una vez dado, el nombre queda fijo salvo corrección explícita:
// "Nein, ich heiße Jana", "Ich heiße nicht Jan, sondern Jana", "Eigentlich heiße ich Jana".
const CORRECTION_CUE = /\b(?:nein|nee|nicht|falsch|eigentlich|sondern|korrektur|richtig ist|verhört|verhoert)\b/i;

export function explicitNameCorrection(text, current) {
  const raw = dedupeWords(String(text || '').trim());
  if (!raw || !CORRECTION_CUE.test(raw)) return null;
  const sondern = raw.match(/\bsondern\s+(?:ich hei(?:ß|ss)e\s+)?([\p{L}][\p{L}'-]+(?:\s+[\p{L}][\p{L}'-]+)?)/iu);
  let name = sondern ? cleanNameCandidate(sondern[1]) : null;
  if (!name) {
    const inv = raw.match(/\bhei(?:ß|ss)e ich\s+([\p{L}][\p{L}'-]+(?:\s+[\p{L}][\p{L}'-]+)?)/iu);
    name = inv ? cleanNameCandidate(inv[1]) : null;
  }
  if (!name) {
    const tail = raw.replace(/^.*?\b(?:nein|nee|falsch|eigentlich)\b[,.\s]*/i, '');
    name = /\bnicht\b/i.test(tail) ? null : parseGermanName(tail);
  }
  if (!name) return null;
  if (current && fold(name) === fold(current)) return null;
  return name;
}
