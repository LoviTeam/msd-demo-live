// locale.js — Alcampo (es) por defecto. MSD es la demo MSD Hunde (de).
// Si demo !== 'msd', el español de Alcampo no cambia.

const cfg = (typeof window !== 'undefined' && window.LOVI_CONFIG) || {};

export const isMsd = cfg.demo === 'msd';
export const lang = isMsd ? 'de' : ((cfg.lovi && cfg.lovi.lang) || 'es');
export const catalogUrl = cfg.catalog || 'data/products.json?v=2';
export const currency = isMsd ? 'EUR' : 'EUR';

export const extraIds = isMsd
  ? new Set(['msd-scalibor', 'msd-nobivac-respira', 'msd-panacur-paste'])
  : new Set(['alc-987733', 'alc-424734', 'alc-184380']);

// El micrófono alemán destroza marcas. Anam no acepta vocabulario de STT,
// así que el arreglo vive aquí. Lo específico va antes que lo genérico.
export const nameRules = isMsd ? [
  [/petpaste|pet paste|\bpaste\b|welpe|welpen/, 'msd-panacur-paste'],
  [/tablette|tabletten|\bp250\b|\b250\b/, 'msd-panacur-tabs'],
  [/panacur|panakur|panacour|pana ?kur|entwurm|giard|\bwurm|\bwürmer\b|\bwuermer\b/, 'msd-panacur-susp'],
  [/bravecto|braveto|bravekto|flohspritze|\bfloh\b|\bflöhe\b|\bfloehe\b/, 'msd-bravecto'],
  [/scalibor|skalibor|scallibor|halsband|zeckenband|\bzecke|\bzecken\b/, 'msd-scalibor'],
  [/respira|zwingerhusten|bordetella/, 'msd-nobivac-respira'],
  [/nobivac|nobi ?vak|shppi|\bshp\b|staupe|parvo|impfung|impfen/, 'msd-nobivac-shppi'],
  [/numelvi|numerli|juckreiz|\bjucken\b|allergie|\bhaut\b/, 'msd-numelvi'],
  [/posatex|ohrentropfen|otitis|\bohr\b|\bohren\b/, 'msd-posatex'],
  [/vasotop|ramipril|herzschwaeche|herzschwäche|\bherz\b/, 'msd-vasotop'],
] : null;

export const fuzzyNames = isMsd ? {
  'msd-panacur-susp': ['panacur', 'suspension'],
  'msd-panacur-tabs': ['tablette'],
  'msd-panacur-paste': ['paste', 'welpe'],
  'msd-scalibor': ['scalibor', 'halsband'],
  'msd-bravecto': ['bravecto'],
  'msd-nobivac-shppi': ['nobivac', 'impfung'],
  'msd-nobivac-respira': ['respira'],
  'msd-numelvi': ['numelvi', 'juckreiz'],
  'msd-posatex': ['posatex', 'ohr'],
  'msd-vasotop': ['vasotop', 'herz'],
} : null;

export const spokenNames = isMsd ? {
  'msd-panacur-susp': 'Panacur Suspension',
  'msd-panacur-tabs': 'die Panacur Tabletten',
  'msd-panacur-paste': 'die Panacur PetPaste',
  'msd-scalibor': 'das Scalibor Halsband',
  'msd-bravecto': 'Bravecto',
  'msd-nobivac-shppi': 'Nobivac SHPPi',
  'msd-nobivac-respira': 'Nobivac Respira',
  'msd-numelvi': 'Numelvi',
  'msd-posatex': 'Posatex',
  'msd-vasotop': 'Vasotop',
} : null;

export const shortNames = isMsd ? spokenNames : {
  'alc-723308': 'Acuareles',
  'alc-723318': 'Renglones',
  'totto-rayol': 'Rayol',
  'alc-196966': 'mochila de Alcampo',
  'alc-724563': 'mochila de Spiderman',
  'alc-519580': 'cuaderno de Alcampo',
  'alc-683186': 'cuaderno Oxford',
  'alc-426148': 'folios',
  'alc-476713': 'lápices Staedtler',
  'alc-503881': 'lápices de colores',
  'alc-987733': 'rotuladores',
  'alc-184380': 'bolis BIC',
  'alc-220605': 'pegamento Imedio',
  'alc-649478': 'tijera Alpino',
  'alc-424734': 'carpeta de gomas',
};

const copyDe = {
  add: 'Dazu',
  inCart: '✓ dabei',
  inCartN: (n) => `✓ ${n} dabei`,
  remove: 'Raus',
  added: 'Notiert',
  removed: 'Raus',
  emptyCart: 'Die Auswahl ist leer.',
  items: (n) => (n === 1 ? '1 Produkt' : `${n} Produkte`),
  checkoutBtn: 'Auswahl abschließen',
  checkoutDone: 'Notiz bereit',
  shipQ: 'Soll der Hinweis an die Praxisadresse, oder klären Sie es in der Tierarztpraxis?',
  extraQ: 'Noch etwas für den Hund, oder reicht das?',
  extraQs: [
    'Noch etwas für den Hund, oder reicht das?',
    'Soll noch etwas dazu, oder lassen wir es so?',
    'Eine Frage dazu, oder ist die Auswahl komplett?',
    'Noch ein Thema, oder reicht das für den Tierarzt?',
  ],
  needQ: 'Worum geht es beim Hund? Würmer, Zecken, Impfung, Juckreiz, Ohr oder Herz.',
  chipsNeed: ['Würmer', 'Zecken', 'Impfung', 'Juckreiz'],
  chipsExtra: ['Scalibor dazu', 'Was ist das?', 'Das reicht'],
  chipsWant: ['Ja, dazu', 'Zwei Packungen', 'Nur eins', 'Was ist das?'],
  chipsFulfill: ['An die Praxisadresse', 'In der Tierarztpraxis'],
  chipsConfirm: ['Auswahl bestätigen', 'Daten ändern'],
  chipsVerify: ['Ja, das stimmt', 'Nein, ich wiederhole'],
  chipsWhatsApp: ['Ja, per WhatsApp', 'Nein, danke'],
  chipsRestart: ['Nochmal von vorn'],
  chipsEmpty: ['Würmer', 'Zecken', 'Impfung'],
  restart: /^(nochmal|von vorn|neu starten|start over)$/i,
  helloDone: 'Ich bin hier, wenn Sie noch etwas für den Hund brauchen.',
  askRemove: 'Was soll aus der Auswahl raus?',
  removedEmpty: (label) => `${label} ist raus. Die Auswahl ist leer. Worum geht es beim Hund?`,
  removedOk: (label) => `${label} ist raus.`,
  removedAndAdd: (a, b) => `${a} ist raus, ${b} ist notiert`,
  waitFillers: ['Ich sehe kurz nach.', 'Einen Moment.', 'Ich lege das zurecht.', 'Moment, ich habe eine Idee.'],
  longFillers: ['Gleich.', 'Noch einen Moment.', 'Fast soweit.'],
  nudgeAddress: 'Wie lautet Straße, Hausnummer und Ort der Praxis?',
  nudgeContact: 'Auf welche Handynummer soll die WhatsApp, und der Anruf?',
  nudgeConfirm: 'Soll ich die Auswahl bestätigen? Dann geht die WhatsApp raus und ein Berater ruft an.',
  nudgeNeed: 'Worum geht es, Würmer, Zecken, Impfung, Juckreiz, Ohr oder Herz?',
  nudgeExtra: 'Noch eine Frage, oder soll ich die Auswahl so notieren?',
  placing: 'Einen Moment, ich notiere die Auswahl.',
  placingSlow: 'Hmm, einen Moment, ich bin dran.',
  placingSlow2: 'Die Notiz geht gerade raus, einen Augenblick.',
  placingSlow3: 'Fast fertig.',
  placed: 'Die Auswahl ist nicht durchgegangen. Versuchen wir es noch einmal?',
  doneHowShip: 'Der Hinweis geht an die Praxisadresse.',
  doneHowStore: 'Sie klären es in der Tierarztpraxis.',
  doneBye: 'Die Auswahl ist notiert.',
  doneNotify: (wa, call) => [wa ? 'Die Übersicht ist per WhatsApp raus.' : '', call ? 'Ein Berater ruft Sie gleich an.' : ''].filter(Boolean).join(' '),
  doneClose: 'Der Tierarzt entscheidet, was der Hund bekommt. Bis dann.',
  fulfillAsk: () => 'Soll der Hinweis an die Praxisadresse, oder klären Sie es in der Tierarztpraxis?',
  fulfillAgain: 'An die Praxisadresse, oder direkt in der Praxis?',
  shipAskAddr: 'Dann die Adresse der Praxis: Straße, Hausnummer und Ort.',
  storeAskPhone: 'Gut, in der Praxis. Auf welches Handy soll die WhatsApp und der Anruf?',
  needAddr: 'Ich brauche Straße, Hausnummer und Ort.',
  gotAddr: (addr) => `Adresse ${addr}. Auf welches Handy soll die WhatsApp und der Anruf?`,
  needPhone: 'Die Nummer ist mir verrutscht. Können Sie sie Ziffer für Ziffer sagen?',
  needAddrTries: [
    'Das habe ich nicht ganz gehört. Straße, Nummer und Ort, wenn Sie soweit sind.',
    'Das lag an mir. Nochmal Straße und Hausnummer, langsam.',
    'Noch einmal, dann habe ich sie: Straße, Nummer und Ort.',
  ],
  needPhoneTries: [
    'Da ist mir die Hälfte verloren gegangen. Die Handynummer noch einmal, Ziffer für Ziffer?',
    'Das lag an mir. Nochmal die Nummer, langsam.',
    'Immer noch nicht komplett. Eine Ziffer nach der anderen, ich warte.',
  ],
  needPhoneHalf: 'Ich habe nur einen Teil gehört. Die ganze Nummer noch einmal, Ziffer für Ziffer.',
  placingSay: ['Gut, ich notiere das jetzt.', 'Einen Moment, dann ist es raus.', 'Ich mach das, kurz.'],
  confirmLine: (who, arts, _total, how, pay, aviso) =>
    `${who}, ${arts}. ${how}. ${pay}.${aviso} Soll ich die Auswahl bestätigen? Dann schicke ich sie per WhatsApp und ein Berater ruft an.`,
  confirmAgain: 'Auswahl bestätigen, oder wollen Sie etwas ändern?',
  pickupLabel: 'In der Tierarztpraxis',
  shipLabel: 'An die Praxisadresse',
  payStore: 'Der Tierarzt entscheidet',
  payCod: 'Berater ruft an',
  waAsk: [
    'Soll ich die Übersicht per WhatsApp schicken? Danach ruft ein Berater an.',
    'Die Übersicht geht per WhatsApp, und ein Berater ruft an. Soll ich sie schicken?',
    'Schicke ich die Übersicht per WhatsApp? Ein Berater ruft danach an.',
  ],
  waAgain: 'Per WhatsApp, ja oder nein?',
  nudgeVerify: 'Stimmt die Handynummer, ja oder nein?',
  nudgeWhatsApp: 'Soll die Übersicht per WhatsApp, ja oder nein?',
  chipsPause: ['Was ist das?', 'Das reicht'],
  otherLang: 'Ich verstehe auch andere Sprachen. Ich antworte auf Deutsch. Worum geht es beim Hund: Würmer, Zecken oder eine Impfung?',
  placeholder: 'Tippen oder mit LOVI sprechen…',
  priceWord: 'auf Anfrage',
  uiName: 'Name',
  uiWay: 'Weg',
  uiMail: 'E-Mail',
  uiPhone: 'Handy',
  uiClinic: 'Praxis',
  uiHint: 'Hinweis',
  uiOrder: 'Notiz',
  uiCartTitle: 'Ihre Auswahl',
  uiCartNote: 'WhatsApp mit der Übersicht · danach ruft ein Berater an',
  uiEmptyHtml: 'Die Auswahl ist leer.<br/>Sprechen Sie mit LOVI, sie notiert die Produkte für den Tierarzt.',
  uiCrumbs: 'Hunde › <b>Würmer, Zecken, Impfung</b>',
  uiSearch: 'MSD Hunde',
  uiPriceHint: 'Hinweis',
  toastPlaced: (id) => `Notiz ${id} bereit`,
  emptyStart: 'Die Auswahl ist leer. Sagen Sie Würmer, Zecken oder Impfung, dann lege ich sie an.',
  resumeEmpty: 'Die Auswahl ist leer. Was soll hinein?',
  listen: 'Ich höre zu…',
  speaking: 'LOVI spricht…',
  thinking: 'LOVI überlegt…',
  processing: 'Einen Moment…',
  live: 'Live · einfach sprechen',
  demoHint: 'Demo · tippen oder eine Option wählen',
  micBlocked: 'Mikro ist zu · unten tippen',
  noSr: 'Dieser Browser hört nicht · unten tippen',
  callEnded: 'Gespräch beendet',
};

const copyEs = {
  add: 'Añadir',
  inCart: '✓ añadido',
  inCartN: (n) => `✓ ${n} añadidos`,
  remove: 'Quitar',
  added: 'Anotado',
  removed: 'Fuera',
  emptyCart: 'La selección está vacía.',
  items: (n) => (n === 1 ? '1 producto' : `${n} productos`),
  checkoutBtn: 'Cerrar la selección',
  checkoutDone: 'Nota lista',
  shipQ: '¿El aviso a la dirección de la clínica, o lo aclaran en la consulta?',
  extraQ: '¿Algo más para el perro, o con esto basta?',
  extraQs: [
    '¿Algo más para el perro, o con esto basta?',
    '¿Sumamos algo, o lo dejamos así?',
    '¿Alguna duda, o la selección está completa?',
    '¿Otro tema, o con esto basta para el veterinario?',
  ],
  needQ: '¿Qué le pasa al perro? Gusanos, garrapatas, vacuna, picor, oído o corazón.',
  chipsNeed: ['Gusanos', 'Garrapatas', 'Vacuna', 'Picor'],
  chipsExtra: ['Añadir Scalibor', '¿Qué es?', 'Con eso basta'],
  chipsWant: ['Sí, añadirlo', 'Dos envases', 'Solo uno', '¿Qué es?'],
  chipsFulfill: ['A la dirección de la clínica', 'En la consulta'],
  chipsConfirm: ['Confirmar la selección', 'Cambiar datos'],
  chipsVerify: ['Sí, es correcto', 'No, lo repito'],
  chipsWhatsApp: ['Sí, por WhatsApp', 'No, gracias'],
  chipsRestart: ['Empezar de nuevo'],
  chipsEmpty: ['Gusanos', 'Garrapatas', 'Vacuna'],
  restart: /^(empezar de nuevo|otra vez|reiniciar)$/i,
  helloDone: 'Sigo aquí si el perro necesita algo más.',
  askRemove: '¿Qué quitamos de la selección?',
  removedEmpty: (label) => `${label} fuera. La selección está vacía. ¿Qué le pasa al perro?`,
  removedOk: (label) => `${label} fuera.`,
  removedAndAdd: (a, b) => `${a} fuera, ${b} anotado`,
  waitFillers: ['Lo miro un momento.', 'Un momento.', 'Lo dejo preparado.', 'Un momento, se me ocurre algo.'],
  longFillers: ['Ya casi.', 'Un momento más.', 'Casi está.'],
  nudgeAddress: '¿La calle, el número y la ciudad de la clínica?',
  nudgeContact: '¿A qué móvil mando el WhatsApp y la llamada?',
  nudgeConfirm: '¿Confirmo la selección? Luego va el WhatsApp y llama un asesor.',
  nudgeNeed: '¿Qué le pasa: gusanos, garrapatas, vacuna, picor, oído o corazón?',
  nudgeExtra: '¿Alguna duda más, o anoto la selección así?',
  placing: 'Un momento, anoto la selección.',
  placingSlow: 'Un momento, sigo con ello.',
  placingSlow2: 'La nota está saliendo, un segundo.',
  placingSlow3: 'Casi listo.',
  placed: 'La selección no se ha anotado. ¿Lo intentamos otra vez?',
  doneHowShip: 'El aviso va a la dirección de la clínica.',
  doneHowStore: 'Lo aclaran en la consulta.',
  doneBye: 'La selección está anotada.',
  doneNotify: (wa, call) => [wa ? 'El resumen ya ha salido por WhatsApp.' : '', call ? 'Un asesor le llama enseguida.' : ''].filter(Boolean).join(' '),
  doneClose: 'El veterinario decide lo que recibe el perro. Hasta luego.',
  fulfillAsk: () => '¿El aviso a la dirección de la clínica, o lo aclaran en la consulta?',
  fulfillAgain: '¿A la dirección de la clínica, o directamente en la consulta?',
  shipAskAddr: 'Entonces la dirección de la clínica: calle, número y ciudad.',
  storeAskPhone: 'Bien, en la consulta. ¿A qué móvil mando el WhatsApp y la llamada?',
  needAddr: 'Necesito calle, número y ciudad.',
  gotAddr: (addr) => `Dirección ${addr}. ¿A qué móvil mando el WhatsApp y la llamada?`,
  needPhone: 'El número se me ha trabado. ¿Lo dice cifra a cifra?',
  needAddrTries: [
    'No lo he oído bien. Calle, número y ciudad, cuando pueda.',
    'Ha sido cosa mía. Otra vez calle y número, despacio.',
    'Una vez más y lo tengo: calle, número y ciudad.',
  ],
  needPhoneTries: [
    'Se me ha perdido la mitad. ¿El móvil otra vez, cifra a cifra?',
    'Ha sido cosa mía. Otra vez el número, despacio.',
    'Sigue incompleto. Una cifra tras otra, espero.',
  ],
  needPhoneHalf: 'Solo he oído una parte. El número entero otra vez, cifra a cifra.',
  placingSay: ['Bien, lo anoto ahora.', 'Un momento y ya sale.', 'Lo hago, un segundo.'],
  confirmLine: (who, arts, _total, how, pay, aviso) =>
    `${who}, ${arts}. ${how}. ${pay}.${aviso} ¿Confirmo la selección? Luego la mando por WhatsApp y llama un asesor.`,
  confirmAgain: '¿Confirmo la selección, o quiere cambiar algo?',
  pickupLabel: 'En la consulta',
  shipLabel: 'A la dirección de la clínica',
  payStore: 'Lo decide el veterinario',
  payCod: 'Llama un asesor',
  waAsk: [
    '¿Mando el resumen por WhatsApp? Después llama un asesor.',
    'El resumen va por WhatsApp y llama un asesor. ¿Lo mando?',
    '¿Envío el resumen por WhatsApp? Un asesor llama después.',
  ],
  waAgain: '¿Por WhatsApp, sí o no?',
  nudgeVerify: '¿El móvil es correcto, sí o no?',
  nudgeWhatsApp: '¿El resumen por WhatsApp, sí o no?',
  chipsPause: ['¿Qué es?', 'Con eso basta'],
  otherLang: 'Entiendo otros idiomas, pero te contesto en español. ¿Qué le pasa al perro: gusanos, garrapatas o una vacuna?',
  placeholder: 'Escribe o habla con LOVI…',
  priceWord: 'a consultar',
  uiName: 'Nombre',
  uiWay: 'Vía',
  uiMail: 'Correo',
  uiPhone: 'Móvil',
  uiClinic: 'Clínica',
  uiHint: 'Nota',
  uiOrder: 'Apunte',
  uiCartTitle: 'Su selección',
  uiCartNote: 'WhatsApp con el resumen · después llama un asesor',
  uiEmptyHtml: 'La selección está vacía.<br/>Hable con LOVI, anota los productos para el veterinario.',
  uiCrumbs: 'Perros › <b>Gusanos, garrapatas, vacuna</b>',
  uiSearch: 'MSD perros',
  uiPriceHint: 'Nota',
  toastPlaced: (id) => `Nota ${id} lista`,
  emptyStart: 'La selección está vacía. Diga gusanos, garrapatas o vacuna, y la anoto.',
  resumeEmpty: 'La selección está vacía. ¿Qué metemos?',
  listen: 'Te escucho…',
  speaking: 'LOVI está hablando…',
  thinking: 'LOVI está pensando…',
  processing: 'Un momento…',
  live: 'En vivo · habla con LOVI',
  demoHint: 'Escribe o elige una opción',
  micBlocked: 'Micro bloqueado · escribe abajo',
  noSr: 'Este navegador no oye · escribe abajo',
  callEnded: 'Llamada terminada',
};

export let copy = isMsd ? copyDe : null;

let talkLang = 'de';
const statusEs = {
  listen: 'Te escucho…',
  speaking: 'LOVI está hablando…',
  live: 'En vivo · habla con LOVI',
  demoHint: 'Escribe o habla con LOVI',
  micBlocked: 'Micro bloqueado · escribe abajo',
  callEnded: 'Llamada terminada',
};

export function setTalkLang() {
  // La demo MSD habla y se pinta siempre en alemán.
  talkLang = 'de';
  if (isMsd) copy = copyDe;
  return talkLang;
}

export function talkLanguage() { return talkLang; }

const CHIP_EN = {
  'how does it taste': { de: 'Was ist das?', es: '¿Qué es?' },
  'how does it taste?': { de: 'Was ist das?', es: '¿Qué es?' },
  'this is enough': { de: 'Das reicht', es: 'Con eso basta' },
  'what is it': { de: 'Was ist das?', es: '¿Qué es?' },
  'what is it?': { de: 'Was ist das?', es: '¿Qué es?' },
};
const CHIP_DE_ES = {
  'ja, dazu': 'Sí, añadirlo',
  'zwei packungen': 'Dos envases',
  'nur eins': 'Solo uno',
  'was ist das?': '¿Qué es?',
  'das reicht': 'Con eso basta',
  'würmer': 'Gusanos',
  'zecken': 'Garrapatas',
  'impfung': 'Vacuna',
  'juckreiz': 'Picor',
  'scalibor dazu': 'Añadir Scalibor',
  'an die praxisadresse': 'A la dirección de la clínica',
  'in der tierarztpraxis': 'En la consulta',
  'auswahl bestätigen': 'Confirmar la selección',
  'daten ändern': 'Cambiar datos',
  'ja, das stimmt': 'Sí, es correcto',
  'nein, ich wiederhole': 'No, lo repito',
  'ja, per whatsapp': 'Sí, por WhatsApp',
  'nein, danke': 'No, gracias',
  'nochmal von vorn': 'Empezar de nuevo',
};

export function localizeChip(raw) {
  const shown = String(raw || '').trim();
  const key = shown.toLowerCase();
  const en = CHIP_EN[key];
  if (en) return en[talkLang] || en.de;
  if (talkLang === 'es') {
    if (CHIP_DE_ES[key]) return CHIP_DE_ES[key];
    if (/ dazu$/i.test(shown)) return shown.replace(/ dazu$/i, '') + ' también';
  }
  if (talkLang === 'de') {
    const back = Object.keys(CHIP_DE_ES).find((k) => CHIP_DE_ES[k].toLowerCase() === key);
    if (back) return back.charAt(0).toUpperCase() + back.slice(1);
    if (/ también$/i.test(shown)) return shown.replace(/ también$/i, '') + ' dazu';
  }
  if (/\b(how|would|shall|taste|enough|ship|order updates|this is)\b/i.test(shown)) {
    return talkLang === 'es' ? '¿Qué es?' : 'Was ist das?';
  }
  return shown;
}

export function ui(key, es) {
  if (isMsd && copy && copy[key]) return copy[key];
  if (isMsd && talkLang === 'es' && statusEs[key]) return statusEs[key];
  return es;
}

export function money(n) {
  const x = Number(n) || 0;
  if (isMsd) return (copy && copy.priceWord) || 'auf Anfrage';
  void x;
  return x.toLocaleString('es-ES', {
    minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always',
  }) + ' €';
}

// Whisper destroza etapa y marcas. "imto" / "insto" / "inti" = insti.
// Se aplica en el front antes de decidir, y el prompt de Anam tiene la misma lista.
const HEAR_FIX = [
  [/\b(imto|inmto|insto|inti|inst|insit|insiti|instit|instuto|institudo|isnto|istmo|himto|misti|nsti|el mito|el into|el hito|el isto|in ?sti|al ?insti|el ?insti)\b/gi, 'insti'],
  [/\b(primria|primara|prmaria|primaría|primria|pirmari[ao]|peques?|pekes?|pekees)\b/gi, 'primaria'],
  [/\b(rotula|rotulos|rotuladore|rotul)\b/gi, 'rotuladores'],
  [/\b(boligraci[oó]n|boligraf[oa]s?|bol[ií]grafos?)\b/gi, 'bolis'],
  [/\b(borreo|borree|borr[eé]|borro)\b/gi, 'borra'],
  [/\b(okey|okay|oquei|okei|okai|hoque)\b/gi, 'ok'],
  [/\b(lito|lissto|lisot)\b/gi, 'listo'],
  // "para el insti" sale del micro pegado y sin sentido: paralisto,
  // paralelista, paralista. Sin esto ella vuelve a preguntar la etapa.
  [/\b(paralisto|paralelista|paralista|paralisti|palisto|pallisto|paraliso|para ?el ?isto|pa'? ?el ?insti|paralinsti)\b/gi, 'para el insti'],
  // "Palinski", "Palinsky", "Palinsti": otra vez "para el insti" pegado, y ella
  // se lo quedaba como si fuera el nombre del cliente ("¡Genial, Palinski!").
  // Ningún producto ni nombre del catálogo empieza así, se puede mapear entero.
  [/\bpara (?:el |la )?(?:palinski|palinsky|palinsqui|palinsi|palinsti|palinkis)\b/gi, 'para el insti'],
  [/\b(palinski|palinsky|palinsqui|palinsi|palinsy|palinsti|palinstis|palinkis|palinky|palinquis|palinsk|palisky|parinski|paliski)\b/gi, 'para el insti'],
  // Y separado: "Para Listy", que además se lo quedaba como nombre del peque.
  // "listy" y "listi" no existen en español; "lista" y "listo" SÍ y no se tocan.
  [/\bpara (?:el |la )?(?:listy|listi|liste|listis|isti|instis|linsti|lysti)\b/gi, 'para el insti'],
  [/\b(listy|listys|lysti)\b/gi, 'insti'],
  [/\ba la eso\b/gi, 'al instituto'],
  [/\bla eso\b/gi, 'el instituto'],
  [/\b(alcade|alcalde|alcamo|alcamopo)\b/gi, 'alcampo'],
];
const HEAR_NEAR = [
  ['insti', 2], ['instituto', 3], ['primaria', 3], ['infantil', 3],
  ['alcampo', 2], ['sobrino', 2],
];

function _editHear(a, b) {
  const p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = p[0];
    p[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = p[j];
      p[j] = Math.min(p[j] + 1, p[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = cur;
    }
  }
  return p[b.length];
}

export function hear(text) {
  if (isMsd || !text) return text;
  let s = String(text);
  for (const [re, to] of HEAR_FIX) s = s.replace(re, to);
  const bare = s.replace(/[¿?¡!.,;:]/g, '').trim();
  // Solo lo que el micro deja irreconocible ("is", "iis", "see" por "sí").
  // "claro", "venga", "dale", "perfecto" son español perfecto y los entiende el
  // modelo: traducirlos aquí a "sí" era decidir por él y encima perdía matices.
  if (/^(is|see|sea|iis|sii+|okey|okei|okai)$/i.test(bare)) return 'sí';
  s = s.replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{3,}/g, (w) => {
    const n = w.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    for (const [canon, max] of HEAR_NEAR) {
      if (Math.abs(n.length - canon.length) > max) continue;
      if (_editHear(n, canon) <= max) return canon;
    }
    return w;
  });
  return s;
}

// Cantidades en palabras. El modelo escribía "te pongo 3" y la voz lo leía
// regular; y en femenino "una" suena a dependienta, "uno" a robot.
const NUM_WORDS = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho',
  'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete',
  'dieciocho', 'diecinueve', 'veinte'];
export function numWord(n) {
  const i = Number(n);
  if (!Number.isFinite(i) || i < 0 || i > 20 || Math.floor(i) !== i) return String(n);
  return NUM_WORDS[i];
}

export function moneySpeak(n) {
  if (!isMsd) return null;
  void n;
  return 'der Tierarzt entscheidet';
}
