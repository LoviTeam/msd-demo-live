// brain.js — guion local Vuelta al cole (Alcampo). Emite ‹add:ID› / ‹checkout›.

const has = (t, ...words) => words.some((w) => t.includes(w));

export class Brain {
  constructor() { this.reset(); this._newChannel(); }

  _newChannel() {
    this.channelId = 'web_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }

  reset() {
    this.state = 'ask_name';
    this.userName = null;
    this._voiceMarked = false;
  }

  start() {
    this.state = 'ask_name';
    this.userName = null;
    return {
      say: '¡Hola! Ya está aquí la vuelta al cole. Soy LOVI, de Alcampo. Cuéntame, ¿cómo te llamas?',
      chips: [],
    };
  }

  next() {
    const canned = {
      ask_stage: 'primaria',
      ask_extra: 'sí, rotuladores y carpeta',
      close: 'tramitar pedido',
    };
    if (this.state === 'ask_name') return this.start();
    if (this.state === 'greet') return this.start();
    return this.handle(canned[this.state] || 'sí');
  }

  handle(input) {
    const t = (input || '').toLowerCase();
    switch (this.state) {
      case 'ask_name':
        return this._onName(input);
      case 'greet':
      case 'ask_stage':
        return this._kit(t);
      case 'ask_extra':
        return this._extra(t);
      default:
        return this._close();
    }
  }

  _onName(input) {
    const tagged = String(input || '').trim().replace(/[.!?…]+$/g, '').trim();
    const m = tagged.match(/^(?:hola[, ]+)?(?:soy|me llamo|mi nombre es)?\s*([a-záéíóúñü]+(?:\s+[a-záéíóúñü]+)?)$/i);
    const name = m && m[1] && !/instituto|primaria|mochila|hola|vale/i.test(m[1])
      ? m[1].replace(/\b\p{L}/gu, (c) => c.toUpperCase())
      : null;
    if (!name) {
      return { say: 'Dime tu nombre y arrancamos. ¿Cómo te llamas?', chips: [] };
    }
    this.userName = name;
    this.state = 'ask_stage';
    return {
      say: `${name}, qué bien. Ya está aquí la vuelta al cole, vamos a ver qué necesitas. Una mochila que aguante, las Totto son muy resistentes, y si es peque las de rueditas para que no le duela la espalda. ‹focus:alc-723308› ¿Es para primaria o ya para el insti?`,
      chips: ['Primaria', 'Instituto'],
    };
  }

  _kit(t) {
    this.state = 'ask_extra';
    const eso = has(t, 'eso', 'insti', 'secundaria', 'instituto', 'eso');
    let say;
    if (eso) {
      say = (this.userName ? `${this.userName}, ` : '') + 'mira, para el insti te dejo la Totto Acuareles, que es muy resistente y la espalda va acolchada, más Oxford, folios y lápices, para que vaya a estudiar con ganas. ' +
        '‹focus:alc-723308›‹add:alc-723308›‹add:alc-683186›‹add:alc-426148›‹add:alc-476713› ' +
        '¿Le sumamos carpeta y bolis BIC, o los rotuladores?';
    } else {
      say = 'Para los peques, la Totto Renglones con rueditas, así no le duele la espalda, y el material del curso. Qué bien. ' +
        '‹focus:alc-723318›‹add:alc-723318›‹add:alc-519580›‹add:alc-503881›‹add:alc-649478›‹add:alc-220605› ' +
        '¿Le añadimos rotuladores y carpeta?';
    }
    return { say, chips: ['Rotuladores y carpeta', 'Bolis BIC', 'Los dos', 'Con esto vale'] };
  }

  _extra(t) {
    this.state = 'close';
    const extra = has(t, 'rotul', 'carpeta', 'boli', 'bic', 'los dos', 'todo', 'sí', 'si');
    const nada = has(t, 'vale', 'nada', 'no', 'así', 'asi', 'basta');
    let say = '';
    if (!nada && extra) {
      say += 'Te sumo los rotuladores Staedtler, la carpeta de gomas y los bolis BIC. ‹add:alc-987733›‹add:alc-424734›‹add:alc-184380› ';
    }
    if (!say) say = 'Perfecto, lo dejamos con el kit. ';
    say += '¿Lo recoges hoy en tu Alcampo o te lo envío a casa? ‹checkout›';
    return { say, chips: ['Recoger en tienda', 'Envío a domicilio'] };
  }

  _close() {
    this.state = 'post';
    return { say: 'Cuando quieras cerramos el pedido. Lo dejo en tu carrito de la compra.', chips: ['Tramitar pedido', 'Empezar de nuevo'] };
  }
}
