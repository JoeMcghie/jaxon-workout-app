import type { AlarmSound, Settings } from '../types';

// Sounds are synthesised with the Web Audio API, so there are no sound files to load
// and they work offline. iPhone only allows audio after a tap, so call unlockAudio()
// from a button press (Start session, Start timer).

let ctx: AudioContext | undefined;

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

export function setSoundMode(mode: Settings['soundMode']): void {
  // Safari 17+ (iOS 17+): 'playback' plays even with the silent switch on, but may pause
  // music; 'ambient' mixes with music and respects the silent switch.
  const nav = navigator as AudioSessionNav;
  if (nav.audioSession) {
    try {
      nav.audioSession.type = mode === 'override' ? 'playback' : 'ambient';
    } catch {
      /* not supported */
    }
  }
}

export function unlockAudio(): void {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  // Play a silent blip; iOS needs a sound started inside the tap to unlock output.
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  g.gain.value = 0;
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.01);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.6, freqEnd?: number) {
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (freqEnd) o.frequency.linearRampToValueAtTime(freqEnd, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.setValueAtTime(vol, t0 + dur - 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export function beep(kind: 'soft' | 'tick' | 'go' = 'tick'): void {
  if (!ctx) return;
  if (kind === 'soft') tone(660, 0, 0.12, 'sine', 0.25);
  else if (kind === 'go') tone(1320, 0, 0.35, 'square', 0.35);
  else tone(880, 0, 0.15, 'square', 0.35);
}

export function playAlarm(sound: AlarmSound): void {
  if (!ctx) return;
  switch (sound) {
    case 'whistle':
      // Referee-style: two trills then a long blast
      for (let i = 0; i < 2; i++) tone(2600, i * 0.22, 0.18, 'sine', 0.5, 2900);
      tone(2700, 0.5, 0.8, 'sine', 0.55, 3000);
      tone(2750, 0.5, 0.8, 'triangle', 0.25, 2950);
      break;
    case 'beep':
      for (let i = 0; i < 4; i++) tone(1000, i * 0.25, 0.15, 'square', 0.4);
      break;
    case 'bell':
      tone(880, 0, 1.2, 'sine', 0.6);
      tone(1760, 0, 0.8, 'sine', 0.25);
      tone(880, 0.6, 1.2, 'sine', 0.5);
      break;
    case 'buzzer':
      tone(180, 0, 0.9, 'sawtooth', 0.5);
      break;
    case 'chime':
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.15, 0.5, 'sine', 0.45));
      break;
  }
}

export function speak(text: string): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.05;
  window.speechSynthesis.speak(u);
}

export const ALARM_LABELS: Record<AlarmSound, string> = {
  whistle: 'Whistle',
  beep: 'Beeps',
  bell: 'Bell',
  buzzer: 'Buzzer',
  chime: 'Chime',
};
