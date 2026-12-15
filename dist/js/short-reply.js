// Un "Ja" o "Nein" corto ya es un turno completo: no se retiene esperando
// el resto de la frase (port de isCompleteShortReply de Schär, 30 nov 2026,
// user-turn-hold.js). Solo cuentan respuestas de sí/no de 1-2 palabras.
const YES_NO = '(?:ja|jawohl|jap|jep|jo|nein|nee|ne|nö|noe|okay|ok|genau|gerne|gern|klar|passt|stimmt|richtig|sí|si|no|vale)';
const TAIL = '(?:bitte|danke|gerne|gern|genau|klar|natürlich|sicher|gut)';
const RE = new RegExp(`^${YES_NO}(?:\\s+${TAIL})?$`, 'i');

export function isCompleteShortReply(text) {
  const t = String(text || '').toLowerCase().replace(/[¡!¿?.,…'"’”„“]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return false;
  if (t.split(' ').length > 2) return false;
  return RE.test(t);
}
