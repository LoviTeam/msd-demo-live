// LOVI's connection to Anam. She hears the customer and the model answers.
// This file only carries events. It decides nothing about the conversation.
// While she is speaking the microphone stays closed, so her own voice coming
// back from the speakers does not cut the hello.
import { spokenCall, ownNote } from './visit.js?v=1';

const sdk = import('https://esm.sh/@anam-ai/js-sdk@4.25.0');

const LOUD = 0.012;

export async function sessionToken(persona, label) {
  const res = await fetch('/api/session-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ persona, label }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 409 && data.error === 'stale_page') {
    const stale = new Error('stale page');
    stale.build = String(data.build || '');
    throw stale;
  }
  if (!res.ok || !data.sessionToken) throw new Error(`session-token ${res.status}`);
  return data.sessionToken;
}

export class Lovi {
  constructor({ videoId, persona, tools, on }) {
    this.videoId = videoId;
    this.persona = persona;
    this.tools = tools || {};
    this.on = on || {};
    this.client = null;
    this.live = false;
    this.userSpeaking = false;
    this.toolsRunning = 0;
    this.lastLoudAt = 0;
    this._meter = null;
    this._audio = null;
    this._line = { id: '', text: '' };
    this._lastUser = '';
    this._opening = '';
    this._channel = false;
    this._inputOn = true;
    this._heardHer = false;
    this._earFrom = 0;
  }

  _emit(name, ...args) {
    try { if (typeof this.on[name] === 'function') this.on[name](...args); } catch (e) { console.warn('[lovi]', name, e); }
  }

  async start(label, token) {
    this._emit('status', 'connecting');
    const [{ createClient, AnamEvent }, permit] = await Promise.all([sdk, token || sessionToken(this.persona, label)]);
    const client = createClient(permit);
    this.client = client;
    window.__anam = client;

    const ready = new Promise((resolve) => {
      client.addListener(AnamEvent.SESSION_READY, () => {
        this.live = true;
        this._earFrom = Date.now();
        this._setInput(false);
        this._watchVoice();
        this._emit('status', 'live');
        this._sendOpening();
        resolve();
      });
    });
    client.addListener(AnamEvent.DATA_CHANNEL_OPEN, () => {
      this._channel = true;
      this._sendOpening();
    });
    client.addListener(AnamEvent.CONNECTION_CLOSED, (reason) => {
      const was = this.live;
      this.live = false;
      this._stopMeter();
      if (was) this._emit('status', 'closed', reason);
    });
    client.addListener(AnamEvent.MESSAGE_STREAM_EVENT_RECEIVED, (ev) => {
      if (!ev || ev.role === 'user' || !ev.content) return;
      if (ev.id !== this._line.id) this._line = { id: ev.id, text: '', stray: false, note: false };
      this._line.text += ev.content;
      let text = this._line.text.trim();
      const note = ownNote(text);
      if (note >= 0) {
        if (!this._line.note) {
          this._line.note = true;
          try { client.interruptPersona(); } catch (e) { console.warn('[lovi] interrupt', e); }
        }
        text = text.slice(0, note).trim();
      }
      text = text.replace(/\s*[\[(]\s*$/, '');
      if (!text) return;
      if (text.startsWith('{')) {
        if (this._line.stray) return;
        const call = spokenCall(text) || (text.length > 300 ? { tool: '', args: {} } : null);
        if (!call) return;
        this._line.stray = true;
        try { client.interruptPersona(); } catch (e) { console.warn('[lovi] interrupt', e); }
        this._emit('strayCall', call.tool, call.args);
        return;
      }
      this._emit('speaking', text);
    });
    client.addListener(AnamEvent.MESSAGE_HISTORY_UPDATED, (messages) => {
      const last = messages && messages[messages.length - 1];
      if (!last || last.role !== 'user') return;
      const key = `${last.id}|${last.content}`;
      if (key === this._lastUser) return;
      this._lastUser = key;
      this._emit('userTurn', String(last.content || '').trim());
    });
    client.addListener(AnamEvent.USER_SPEECH_STARTED, () => { this.userSpeaking = true; });
    client.addListener(AnamEvent.USER_SPEECH_ENDED, () => { this.userSpeaking = false; });
    client.addListener(AnamEvent.MIC_PERMISSION_DENIED, () => this._emit('status', 'no-mic'));

    for (const [name, fn] of Object.entries(this.tools)) {
      client.registerToolCallHandler(name, {
        onStart: async (payload) => {
          const args = (payload && (payload.arguments || payload.args || payload.eventData)) || {};
          this.toolsRunning += 1;
          try {
            const result = String((await fn(args)) || '');
            console.log('[tool]', name, JSON.stringify(args), '→', result);
            this._emit('result', name, result);
            return result;
          } catch (e) {
            console.warn('[tool]', name, e);
            return 'That did not work on the screen. Tell them briefly, in German, and ask them to say it again.';
          } finally {
            this.toolsRunning -= 1;
          }
        },
      });
    }

    await client.streamToVideoElement(this.videoId);
    this._unlockSound();
    await ready;
    this._unlockSound();
    const retry = setInterval(() => {
      if (this._meter || !this.live) return clearInterval(retry);
      return this._watchVoice();
    }, 300);
  }

  _watchVoice() {
    const video = document.getElementById(this.videoId);
    const stream = video && video.srcObject;
    this._unlockSound();
    if (!stream || !stream.getAudioTracks().length || this._meter) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this._audio = this._audio || window.__loviAudioCtx || new AC();
    if (this._audio.state === 'suspended') this._audio.resume().catch(() => {});
    const analyser = this._audio.createAnalyser();
    analyser.fftSize = 1024;
    this._audio.createMediaStreamSource(stream).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    this._meter = setInterval(() => {
      analyser.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      if (Math.sqrt(sum / data.length) > LOUD) {
        this.lastLoudAt = Date.now();
        this._heardHer = true;
      }
      // The speakers put her own hello back in the microphone. Cutting her
      // there stops the sound and leaves the words. The microphone stays
      // closed until she has spoken and paused. A person is heard then.
      const quiet = this.quietMs();
      const stalled = !this._heardHer && this._earFrom && Date.now() - this._earFrom > 8000;
      this._setInput(stalled || (this._heardHer && quiet >= 700));
    }, 50);
  }

  _unlockSound() {
    const video = document.getElementById(this.videoId);
    if (!video) return;
    video.muted = false;
    const play = video.play && video.play();
    if (play && play.catch) play.catch(() => {});
  }

  _setInput(on) {
    if (!this.client || this._inputOn === on) return;
    this._inputOn = on;
    try {
      if (on) this.client.unmuteInputAudio();
      else this.client.muteInputAudio();
    } catch (e) { /* the engine already has its own ear */ }
  }

  _stopMeter() {
    clearInterval(this._meter);
    this._meter = null;
  }

  quietMs() { return this.lastLoudAt ? Date.now() - this.lastLoudAt : Infinity; }

  open(text) {
    this._opening = text;
    this._sendOpening();
  }

  _sendOpening() {
    if (!this._opening || !this.live || !this._channel) return;
    const text = this._opening;
    this._opening = '';
    this.send(text);
  }

  send(text) {
    if (!this.live) return;
    try { this.client.sendUserMessage(text); } catch (e) { console.warn('[lovi] send', e); }
  }

  context(text) {
    if (!this.live) return;
    try { this.client.addContext(text); } catch (e) { console.warn('[lovi] context', e); }
  }

  mute(on) {
    if (!this.client) return;
    try { if (on) this.client.muteInputAudio(); else this.client.unmuteInputAudio(); } catch (e) { console.warn('[lovi] mute', e); }
    this._inputOn = !on;
  }

  async stop() {
    const client = this.client;
    this.live = false;
    this.client = null;
    this._opening = '';
    this._channel = false;
    this._stopMeter();
    if (client) await client.stopStreaming().catch(() => {});
  }
}
