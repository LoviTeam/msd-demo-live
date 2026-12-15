// The room is not a person. A voice in the speech band, held for a moment,
// means someone is talking to her and she stops. A rumble, a hiss or a knock
// does not: the microphone stays closed to her while she is speaking, so the
// noise never becomes a turn and never cuts her off.

export const OPEN_MS = 140;
export const STOP_MS = 300;

// Byte frequency bins, 0–255, evenly spaced from 0 Hz to sampleRate/2.
export function frameKind(bins, sampleRate) {
  if (!bins || !bins.length || !(sampleRate > 0)) return 'quiet';
  const nyquist = sampleRate / 2;
  let total = 0;
  let voice = 0;
  let low = 0;
  let max = 0;
  for (let i = 0; i < bins.length; i++) {
    const v = bins[i] || 0;
    const hz = ((i + 0.5) * nyquist) / bins.length;
    total += v;
    if (v > max) max = v;
    if (hz < 180) low += v;
    else if (hz >= 280 && hz <= 3400) voice += v;
  }
  if (max < 18) return 'quiet';
  // The room sits under 180 Hz, or nowhere in particular. A person sits in the
  // band where vowels and consonants are.
  if (voice < low * 1.2) return 'noise';
  if (voice < total * 0.42) return 'noise';
  return 'voice';
}

// kind is what the last slice of microphone was. dt is how many milliseconds
// that slice lasted. open: let her engine hear the microphone. stop: she is
// talking and a person has been in the speech band long enough to mean it.
export function nextHear(prev, kind, dt) {
  const voiceMs = kind === 'voice' ? (Number(prev && prev.voiceMs) || 0) + (Number(dt) || 0) : 0;
  return {
    voiceMs,
    open: voiceMs >= OPEN_MS,
    stop: voiceMs >= STOP_MS,
  };
}

// While she is quiet the microphone stays open, so the answer is not clipped.
// While she is speaking, only a held voice opens it and stops her.
export function bargeDecision({ sheTalks, kind, voiceMs, dt, stoppedAlready }) {
  if (!sheTalks) return { voiceMs: 0, open: true, stop: false };
  const next = nextHear({ voiceMs }, kind, dt);
  return { voiceMs: next.voiceMs, open: next.open, stop: next.stop && !stoppedAlready };
}

// Same capture the rest of MSD already uses: echo off, noise suppression on,
// automatic gain off (it turned the room up in the pauses), voice isolation
// when the browser allows it.
export function micAudio({ deviceId = null, basic = false } = {}) {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: false };
  if (!basic) {
    audio.voiceIsolation = true;
    audio.channelCount = 1;
  }
  if (deviceId) audio.deviceId = { exact: deviceId };
  return audio;
}
