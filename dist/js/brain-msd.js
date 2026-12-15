// brain-msd.js — Fallback, wenn Anam nicht denkt. MSD Hunde, Deutsch.
// Dieselbe Schnittstelle wie Brain: start / handle / reset / markClosing / next.

const has = (t, ...words) => words.some((w) => t.includes(w));

export class MsdBrain {
  constructor() { this.reset(); this._newChannel(); }

  _newChannel() {
    this.channelId = 'web_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }

  reset() {
    this.phase = 'ask_name';
    this.userName = null;
    this.askingName = true;
    this.closing = false;
    this.need = null;
    this.offered = [];
    this.said = [];
    this.asks = 0;
    this._voiceMarked = false;
  }

  markClosing() { this.closing = true; }

  start() {
    this.reset();
    return {
      say: 'Hallo, ich bin LOVI von MSD Tiergesundheit. Ich helfe Ihnen, das passende Produkt für Ihren Hund zu finden. Wie darf ich Sie nennen?',
      chips: [],
    };
  }

  next() {
    const canned = { ask_need: 'wür mer', offer: 'ja bitte', ask_extra: 'das reicht', close: 'praxis' };
    if (this.phase === 'ask_name') return this.start();
    return this.handle(canned[this.phase] || 'ja');
  }

  handle(input) {
    const t = (input || '').toLowerCase();
    if (this.phase === 'ask_name') return this._onName(input);
    const tip = this._advise(t);
    if (tip) return tip;
    if (this.phase === 'ask_need') return this._kit(t);
    if (this.phase === 'offer') return this._answerOffer(t);
    if (this.phase === 'ask_extra') return this._extra(t);
    return this._close();
  }

  _advise(t) {
    const asking = has(t, 'was ist', 'wofür', 'wofur', 'wie viel', 'wieviel', 'dosis', 'milligramm', 'tropfen');
    if (!asking) return null;
    const who = this.userName ? `${this.userName}, ` : '';
    if (has(t, 'wie viel', 'wieviel', 'dosis', 'milligramm', 'tropfen', 'tablette')) {
      return { say: `${who}die Menge legt der Tierarzt fest, die rechne ich nicht aus. Worum geht es beim Hund, Würmer, Zecken, Impfung, Juckreiz, Ohr oder Herz?`, chips: ['Würmer', 'Zecken', 'Impfung'] };
    }
    return null;
  }

  _isNameEcho(text) {
    const t = String(text || '').trim().toLowerCase();
    return /wie darf ich|wie heißen sie|ich bin lovi|msd tiergesundheit/.test(t);
  }

  _parseName(text) {
    let raw = String(text || '').trim().replace(/[.!?…]+$/g, '').trim();
    if (!raw || raw.length > 42) return null;
    if (this._isNameEcho(raw)) return null;
    raw = raw.replace(/^(ja|nein|ok|okay|also|ähm|ah|hallo|hi|danke|bitte|genau|gut)[,.\s]+/i, '').trim();
    if (!raw) return null;
    const tagged = raw.match(/^(?:ich bin|ich heiße|ich heisse|mein name ist|name ist|hier ist)\s+(.+)$/i);
    const bare = raw.match(/^([\p{L}]+(?:\s+[\p{L}]+){0,2})$/iu);
    const name = ((tagged && tagged[1]) || (bare && bare[1]) || '').trim();
    if (!name || name.length < 2) return null;
    if (/\d/.test(name)) return null;
    const n = name.toLowerCase();
    if (/hund|wurm|zecke|impf|panacur|scalibor|ja|nein|danke|bitte|lovi|msd/.test(n)) return null;
    return name.split(/\s+/).map((part) => part.replace(/\b\p{L}/gu, (c) => c.toUpperCase())).join(' ');
  }

  _onName(input) {
    if (this._isNameEcho(input)) return { say: '', chips: [] };
    const name = this._parseName(input);
    if (!name) {
      return { say: 'Wie darf ich Sie nennen? Danach sehen wir, was der Hund braucht.', chips: [] };
    }
    this.userName = name;
    this.askingName = false;
    this.phase = 'ask_need';
    return {
      say: `Freut mich, ${name}. Worum geht es beim Hund, Würmer, Zecken, eine Impfung, Juckreiz, das Ohr oder das Herz?`,
      chips: ['Würmer', 'Zecken', 'Impfung', 'Juckreiz'],
    };
  }

  _kit(t) {
    const who = this.userName ? `${this.userName}, ` : '';
    if (has(t, 'wurm', 'giard', 'entwurm')) {
      this.need = 'wurm';
      this.phase = 'offer';
      return { say: `${who}dann ist Panacur Suspension die Entwurmung zum Eingeben. Der Tierarzt legt die Menge fest. Soll ich sie in die Auswahl legen? ‹focus:msd-panacur-susp›`, chips: ['Ja, dazu', 'Lieber die Paste', 'Das reicht'] };
    }
    if (has(t, 'zecke', 'floh', 'halsband')) {
      this.need = 'zecke';
      this.phase = 'offer';
      return { say: `${who}Scalibor ist das Halsband gegen Zecken, aus der Apotheke, nicht für Katzen. Soll es in die Auswahl? ‹focus:msd-scalibor›`, chips: ['Ja, dazu', 'Lieber die Spritze', 'Das reicht'] };
    }
    if (has(t, 'impf', 'staupe', 'parvo', 'welpe')) {
      this.need = 'impf';
      this.phase = 'offer';
      return { say: `${who}Nobivac SHPPi ist die Impfung gegen Staupe, Parvo, Hepatitis und Parainfluenza. Der Tierarzt impft. Soll ich sie notieren? ‹focus:msd-nobivac-shppi›`, chips: ['Ja, dazu', 'Auch Zwingerhusten', 'Das reicht'] };
    }
    if (has(t, 'juck', 'allerg', 'haut')) {
      this.need = 'haut';
      this.phase = 'offer';
      return { say: `${who}Numelvi ist gegen Juckreiz bei einer Allergie. Zuerst klärt der Tierarzt die Ursache. Soll ich es notieren? ‹focus:msd-numelvi›`, chips: ['Ja, dazu', 'Das reicht'] };
    }
    if (has(t, 'ohr', 'ohren')) {
      this.need = 'ohr';
      this.phase = 'offer';
      return { say: `${who}Posatex sind Ohrentropfen. Der Tierarzt sieht vorher ins Ohr. Soll ich sie in die Auswahl legen? ‹focus:msd-posatex›`, chips: ['Ja, dazu', 'Das reicht'] };
    }
    if (has(t, 'herz')) {
      this.need = 'herz';
      this.phase = 'offer';
      return { say: `${who}Vasotop ist für eine Herzschwäche, nur nach Untersuchung. Soll ich es für den Rückruf notieren? ‹focus:msd-vasotop›`, chips: ['Ja, dazu', 'Das reicht'] };
    }
    return { say: `${who}Würmer, Zecken, Impfung, Juckreiz, Ohr oder Herz. Was liegt beim Hund an?`, chips: ['Würmer', 'Zecken', 'Impfung'] };
  }

  _answerOffer(t) {
    const who = this.userName ? `${this.userName}, ` : '';
    if (has(t, 'reicht', 'nichts', 'fertig', 'nein danke', 'passt')) {
      this.phase = 'close';
      return this._close();
    }
    if (has(t, 'paste')) {
      this.phase = 'ask_extra';
      return { say: `${who}die PetPaste liegt in der Auswahl. Noch etwas, oder reicht das? ‹add:msd-panacur-paste›`, chips: ['Scalibor dazu', 'Das reicht'] };
    }
    if (has(t, 'spritze', 'bravecto')) {
      this.phase = 'ask_extra';
      return { say: `${who}Bravecto notiert, die Spritze gibt der Tierarzt. Noch etwas, oder reicht das? ‹add:msd-bravecto›`, chips: ['Das reicht'] };
    }
    if (has(t, 'zwinger', 'respira')) {
      this.phase = 'ask_extra';
      return { say: `${who}Nobivac Respira ist notiert. Noch etwas, oder reicht das? ‹add:msd-nobivac-respira›`, chips: ['Das reicht'] };
    }
    const id = this.need === 'zecke' ? 'msd-scalibor'
      : this.need === 'impf' ? 'msd-nobivac-shppi'
        : this.need === 'haut' ? 'msd-numelvi'
          : this.need === 'ohr' ? 'msd-posatex'
            : this.need === 'herz' ? 'msd-vasotop'
              : 'msd-panacur-susp';
    this.phase = 'ask_extra';
    return { say: `${who}liegt in der Auswahl. Noch etwas für den Hund, oder reicht das? ‹add:${id}›`, chips: ['Das reicht', 'Noch etwas'] };
  }

  _extra(t) {
    if (has(t, 'reicht', 'nichts', 'fertig', 'nein', 'passt', 'alles')) return this._close();
    if (has(t, 'scalibor', 'zecke', 'halsband')) {
      return { say: 'Scalibor ist dazu notiert. Reicht das, oder noch etwas? ‹add:msd-scalibor›', chips: ['Das reicht'] };
    }
    return { say: 'Noch etwas für den Hund, oder reicht das?', chips: ['Das reicht', 'Zecken', 'Impfung'] };
  }

  _close() {
    this.phase = 'close';
    this.closing = true;
    return {
      say: 'Soll der Hinweis an die Praxisadresse, oder klären Sie es direkt in der Tierarztpraxis? Danach schicke ich die Übersicht per WhatsApp, und ein Berater ruft an. ‹checkout›',
      chips: ['Praxisadresse', 'In der Praxis'],
    };
  }
}
