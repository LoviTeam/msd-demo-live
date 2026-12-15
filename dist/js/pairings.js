// pairings.js — Begleiter nach jedem Add (Demo MSD Hunde, Deutsch).
// Alcampo importiert diese Datei nicht.

import { nameRules, talkLanguage } from './locale.js?v=66';

const SHORT = {
  'msd-panacur-susp': 'Panacur Suspension',
  'msd-panacur-tabs': 'Panacur Tabletten',
  'msd-panacur-paste': 'Panacur PetPaste',
  'msd-scalibor': 'Scalibor',
  'msd-bravecto': 'Bravecto',
  'msd-nobivac-shppi': 'Nobivac SHPPi',
  'msd-nobivac-respira': 'Nobivac Respira',
  'msd-numelvi': 'Numelvi',
  'msd-posatex': 'Posatex',
  'msd-vasotop': 'Vasotop',
};

const PAIRINGS = {
  'msd-panacur-susp': [
    { id: 'msd-scalibor', chip: 'Scalibor gegen Zecken', say: 'Wenn der Hund raus geht, liegt Scalibor als Halsband gegen Zecken nah. Soll das auch in die Auswahl, oder lassen wir es?' },
    { id: 'msd-panacur-paste', chip: 'PetPaste für Welpen', say: 'Für Welpen ist die PetPaste oft handlicher. Soll die Paste auch dazu, oder lassen wir es?' },
  ],
  'msd-panacur-tabs': [
    { id: 'msd-scalibor', chip: 'Scalibor dazu', say: 'Zum Entwurmen passt oft noch der Zeckenschutz. Scalibor als Halsband. Soll das dazu, oder lassen wir es?' },
  ],
  'msd-panacur-paste': [
    { id: 'msd-scalibor', chip: 'Scalibor dazu', say: 'Welpen ab 7 Wochen können später das Scalibor Halsband tragen, nicht früher. Soll ich es für den Tierarzt notieren, oder lassen wir es?' },
  ],
  'msd-scalibor': [
    { id: 'msd-bravecto', chip: 'Bravecto, der Tierarzt spritzt', say: 'Bravecto ist die Spritze gegen Flöhe und Zecken, die nur der Tierarzt gibt. Soll ich sie in die Auswahl legen, oder lassen wir es?' },
  ],
  'msd-bravecto': [
    { id: 'msd-scalibor', chip: 'Scalibor als Halsband', say: 'Manche Praxen kombinieren das Gespräch mit Scalibor als Halsband. Soll das auch in die Auswahl, oder reicht Bravecto?' },
  ],
  'msd-nobivac-shppi': [
    { id: 'msd-nobivac-respira', chip: 'Respira gegen Zwingerhusten', say: 'Neben der Grundimpfung gibt es Nobivac Respira gegen Zwingerhusten. Soll das auch notiert werden, oder reicht SHPPi?' },
  ],
  'msd-nobivac-respira': [
    { id: 'msd-nobivac-shppi', chip: 'Nobivac SHPPi dazu', say: 'Die Grundimpfung dazu ist Nobivac SHPPi, Staupe, Parvo, Hepatitis, Parainfluenza. Soll die auch in die Auswahl?' },
  ],
  'msd-numelvi': [
    { id: 'msd-scalibor', chip: 'Zecken und Flöhe prüfen', say: 'Juckreiz hat oft Flöhe oder Zecken als Mitspieler. Scalibor ist das Halsband. Soll ich das für den Tierarzt mit notieren?' },
  ],
  'msd-posatex': [
    { id: 'msd-numelvi', chip: 'Nur wenn die Haut auch juckt', say: 'Wenn neben dem Ohr auch die Haut juckt, gibt es Numelvi. Soll das mit in die Auswahl, oder bleibt es beim Ohr?' },
  ],
  'msd-vasotop': [],
};

const MEAL_PAIRINGS = [
  { re: /\b(welpe|welpen|puppy)\b/, picks: ['msd-panacur-paste', 'msd-nobivac-shppi'], say: (n) => `Beim Welpen notiere ich als Nächstes ${n}. Soll das dazu, oder lassen wir es?` },
  { re: /\b(zecke|zecken|floh|flöhe|floehe|halsband)\b/, picks: ['msd-scalibor', 'msd-bravecto'], say: (n) => `Dazu passt ${n}. Soll das in die Auswahl, oder lassen wir es?` },
  { re: /\b(impf|staupe|parvo|zwinger)\b/, picks: ['msd-nobivac-shppi', 'msd-nobivac-respira'], say: (n) => `Zur Impfung passt ${n}. Soll ich das notieren, oder reicht es so?` },
  { re: /\b(wurm|würmer|wuermer|giard)\b/, picks: ['msd-panacur-susp', 'msd-panacur-paste', 'msd-scalibor'], say: (n) => `Daneben liegt ${n}. Soll das dazu, oder lassen wir es?` },
];

const PRODUCT_PITCH = {
  'msd-panacur-susp': 'Panacur Suspension ist die Entwurmung zum Eingeben für Hunde und Welpen, auch wenn Giardien im Raum stehen. Der Tierarzt legt die Menge fest. Soll ich sie in die Auswahl legen?',
  'msd-panacur-tabs': 'Panacur Tabletten sind die Variante zum Eingeben für Hund und Katze. Die Menge sagt der Tierarzt. Soll ich sie dazulegen?',
  'msd-panacur-paste': 'Die PetPaste ist handlich für Welpen und kleine Hunde. Keine Menge von mir, das macht der Tierarzt. Soll die Paste in die Auswahl?',
  'msd-scalibor': 'Scalibor ist das Halsband gegen Zecken und bestimmte Mücken, über mehrere Monate, aus der Apotheke. Nicht für Katzen. Soll es in die Auswahl?',
  'msd-bravecto': 'Bravecto ist die Spritze gegen Flöhe und Zecken mit langer Wirkdauer. Die gibt nur der Tierarzt, sie geht nicht mit nach Hause. Soll ich sie notieren?',
  'msd-nobivac-shppi': 'Nobivac SHPPi ist die Impfung gegen Staupe, Parvo, Hepatitis und Parainfluenza. Der Tierarzt impft. Soll sie in die Auswahl?',
  'msd-nobivac-respira': 'Nobivac Respira Bb ist die Impfung gegen Zwingerhusten. Der Tierarzt setzt sie. Soll ich sie dazulegen?',
  'msd-numelvi': 'Numelvi sind Tabletten gegen Juckreiz bei einer Allergie. Zuerst sieht der Tierarzt, woher der Juckreiz kommt. Soll ich sie notieren?',
  'msd-posatex': 'Posatex sind Ohrentropfen bei einer akuten Ohrenentzündung. Der Tierarzt sieht ins Ohr, bevor irgendetwas rein kommt. Soll ich sie in die Auswahl legen?',
  'msd-vasotop': 'Vasotop ist für Hunde mit einer chronischen Herzschwäche, nur nach Untersuchung. Soll ich es für den Rückruf notieren?',
};

const TASTE_OPENERS = {
  _default: 'Kurz gesagt, damit Sie es dem Tierarzt zuordnen können.',
};

const TASTE_BODY = {
  'msd-panacur-susp': 'Das ist eine Suspension zum Eingeben gegen Würmer, beim Hund auch bei Giardien. Wie viel, sagt der Tierarzt, nicht ich.',
  'msd-panacur-tabs': 'Das sind Tabletten gegen Würmer bei Hund und Katze. Die Stückzahl rechnet der Tierarzt aus dem Gewicht.',
  'msd-panacur-paste': 'Eine Paste zum Eingeben, praktisch bei Welpen. Die Markierung am Spender erklärt der Tierarzt.',
  'msd-scalibor': 'Ein Halsband, das Zecken und bestimmte Mücken über Monate fernhält. Es ist apothekenpflichtig und nicht für Katzen.',
  'msd-bravecto': 'Eine Spritze in der Praxis gegen Flöhe und Zecken, mit langer Wirkdauer. Nur der Tierarzt verabreicht sie.',
  'msd-nobivac-shppi': 'Ein Impfstoff für die großen Welpenkrankheiten und Parainfluenza. Geimpft wird in der Praxis.',
  'msd-nobivac-respira': 'Ein Impfstoff gegen den Erreger vom Zwingerhusten. Auch den setzt der Tierarzt.',
  'msd-numelvi': 'Tabletten, wenn der Hund wegen einer Allergie juckt. Erst die Ursache klären, dann entscheidet der Tierarzt.',
  'msd-posatex': 'Tropfen für eine akute Ohrenentzündung. Vorher muss der Tierarzt sehen, ob das Trommelfell heil ist.',
  'msd-vasotop': 'Tabletten bei Herzschwäche. Ohne Untersuchung des Herzens gehört das nicht in die Hand.',
};

const WHAT_IS = { ...TASTE_BODY };

function shortName(id) {
  return SHORT[id] || id.replace(/^msd-/, '').replace(/-/g, ' ');
}

export { shortName };

function pickFromList(ids, inCart) {
  return ids.find((id) => !inCart.has(id)) || null;
}

export function suggestPair({ cartIds = [], anchorId = null, userText = '', avoidIds = [] } = {}) {
  const inCart = new Set(cartIds.filter(Boolean));
  const skip = new Set([...inCart, ...avoidIds.filter(Boolean)]);
  const t = String(userText || '').toLowerCase();

  if (t) {
    for (const meal of MEAL_PAIRINGS) {
      if (!meal.re.test(t)) continue;
      const id = pickFromList(meal.picks, skip);
      if (id) {
        const pitch = PRODUCT_PITCH[id];
        return { id, say: pitch || meal.say(shortName(id)), chip: `${shortName(id)} dazu` };
      }
    }
    if (nameRules) {
      for (const [re, id] of nameRules) {
        if (re.test(t) && !inCart.has(id)) {
          const pitch = PRODUCT_PITCH[id];
          return { id, say: pitch || `Soll ich ${shortName(id)} in die Auswahl legen?`, chip: `${shortName(id)} dazu` };
        }
      }
    }
  }

  const anchor = anchorId || cartIds[cartIds.length - 1];
  const list = PAIRINGS[anchor] || [];
  const hit = list.find((p) => !skip.has(p.id));
  if (hit) return hit;

  for (const meal of MEAL_PAIRINGS) {
    if (!meal.re.test(t)) continue;
    const id = pickFromList(meal.picks, skip);
    if (id) return { id, say: meal.say(shortName(id)), chip: `${shortName(id)} dazu` };
  }

  for (const list2 of Object.values(PAIRINGS)) {
    const alt = list2.find((p) => !skip.has(p.id));
    if (alt) return alt;
  }
  return null;
}

export function pairingChip(pair) {
  const base = pair.chip || `${shortName(pair.id)} dazu`;
  if (talkLanguage() === 'es') return base.replace(/ dazu$/i, ' también');
  return base.replace(/ también$/i, ' dazu');
}

export function pairingQuestion(pair) {
  return pair.say || `Soll ${shortName(pair.id)} auch in die Auswahl, oder lassen wir es?`;
}

export function productPitch(id) {
  return PRODUCT_PITCH[id] || null;
}

export function tasteLine(id) {
  return TASTE_BODY[id] || null;
}

export function whatIsTalk(id, { userName = '' } = {}) {
  const body = WHAT_IS[id];
  if (!body) return null;
  const who = userName ? `${userName}, ` : '';
  return `${who}${body} Soll ich es für den Tierarzt notieren?`;
}

export function tasteTalk(id, { userName = '' } = {}) {
  const body = TASTE_BODY[id];
  if (!body) return null;
  const who = userName ? `${userName}, ` : '';
  const opener = TASTE_OPENERS[id] || TASTE_OPENERS._default;
  return `${who}${opener} ${body}`;
}

export function pairingBrainHint({ cartIds = [], anchorId = null, userText = '', avoidIds = [] } = {}) {
  const pair = suggestPair({ cartIds, anchorId, userText, avoidIds });
  if (!pair) return '';
  return `\n[NÄCHSTER BEGLEITER, LANGSAM: ${shortName(pair.id)} (id ${pair.id}). Nach einem Add bestätigen und STOP. Nicht im selben Atemzug anbieten. Ein Produkt, dann warten. Schließen NUR wenn sie sagen, das reicht oder nichts mehr. Keine Dosis.]`;
}
