// Töne, Vibration und Display-anlassen für alle Timer.
//
// iPhone: Web-Töne sind normalerweise stumm, wenn der Lautlos-Schalter an ist –
// auch mit AirPods. Im Modus "always" spielt die App deshalb während eines Timers
// eine stille Audiospur ab (und setzt, wo vorhanden, navigator.audioSession auf
// "playback"). Dann sind die Pieptöne immer hörbar; Musik anderer Apps pausiert dabei.
// Im Modus "mix" laufen die Töne über die Musik, dafür darf das iPhone nicht lautlos sein.
import type { SoundEvent, SoundKind } from '../logic/timerEngine';

export type SoundMode = 'always' | 'mix';
export type ToneKind = SoundKind | 'breathIn' | 'breathOut' | 'test';

let mode: SoundMode = 'always';
let ctx: AudioContext | null = null;
let keepAlive: HTMLAudioElement | null = null;
let users = 0;
let suspendTimer: number | undefined;

type Ctor = typeof AudioContext;
function audioCtor(): Ctor | null {
  if (typeof window === 'undefined') return null;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext ?? null;
}

function applySessionType() {
  try {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = mode === 'always' ? 'playback' : 'ambient';
  } catch {
    /* nicht überall verfügbar */
  }
}

function ensureContext(): AudioContext | null {
  const C = audioCtor();
  if (!C) return null;
  applySessionType();
  try {
    ctx ??= new C();
    if (ctx.state !== 'running') void ctx.resume();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** 0,5 s Stille als WAV (8 kHz, 8 Bit). */
function silentWavUrl(): string {
  const samples = 4000;
  const buf = new ArrayBuffer(44 + samples);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, 'data');
  v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

function startKeepAlive() {
  if (mode !== 'always' || !audioCtor()) return;
  try {
    if (!keepAlive) {
      keepAlive = new Audio(silentWavUrl());
      keepAlive.loop = true;
      keepAlive.setAttribute('playsinline', '');
      keepAlive.setAttribute('x-webkit-airplay', 'deny');
    }
    void keepAlive.play().catch(() => {});
  } catch {
    keepAlive = null;
  }
}

function stopKeepAlive() {
  try {
    keepAlive?.pause();
  } catch {
    /* egal */
  }
}

export function setSoundMode(next: SoundMode) {
  mode = next;
  applySessionType();
  if (mode === 'mix') stopKeepAlive();
  else if (users > 0) startKeepAlive();
}

export function getSoundMode(): SoundMode {
  return mode;
}

// ---------- Display anlassen ----------
type WakeLockSentinelLike = { release: () => Promise<void> };
let wakeLock: WakeLockSentinelLike | null = null;

async function keepScreenOn(on: boolean) {
  try {
    const nav = navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } };
    if (on && !wakeLock && nav.wakeLock) wakeLock = await nav.wakeLock.request('screen');
    if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch {
    wakeLock = null;
  }
}

/**
 * Ton und Display für einen laufenden Timer reservieren.
 * Muss direkt nach einem Tipp aufgerufen werden (sonst blockiert der Browser den Ton).
 */
export function acquireSound() {
  users++;
  window.clearTimeout(suspendTimer);
  ensureContext();
  startKeepAlive();
  void keepScreenOn(true);
}

export function releaseSound() {
  users = Math.max(0, users - 1);
  if (users > 0) return;
  void keepScreenOn(false);
  // kurz warten, damit der letzte Ton noch zu Ende spielt
  suspendTimer = window.setTimeout(() => {
    if (users > 0) return;
    stopKeepAlive();
    void ctx?.suspend().catch(() => {});
  }, 2500);
}

/** Nach dem Zurückkehren in die App: Ton und Display wieder aktivieren. */
export function refreshSound() {
  if (users === 0) return;
  ensureContext();
  startKeepAlive();
  void keepScreenOn(true);
}

// ---------- Töne ----------
interface Scheduled {
  osc: OscillatorNode;
  startAt: number;
}
let scheduled: Scheduled[] = [];

const PATTERNS: Record<ToneKind, { freq: number; dur: number; gap?: number }[]> = {
  tick: [{ freq: 660, dur: 0.09 }],
  pause: [
    { freq: 880, dur: 0.2, gap: 0.12 },
    { freq: 880, dur: 0.2 },
  ],
  go: [
    { freq: 660, dur: 0.14, gap: 0.06 },
    { freq: 880, dur: 0.14, gap: 0.06 },
    { freq: 1175, dur: 0.32 },
  ],
  done: [
    { freq: 1175, dur: 0.25, gap: 0.1 },
    { freq: 1175, dur: 0.6 },
  ],
  breathIn: [{ freq: 520, dur: 0.14 }],
  breathOut: [{ freq: 390, dur: 0.14 }],
  test: [
    { freq: 660, dur: 0.14, gap: 0.06 },
    { freq: 880, dur: 0.14, gap: 0.06 },
    { freq: 1175, dur: 0.32 },
  ],
};

function scheduleTone(c: AudioContext, freq: number, dur: number, startAt: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(0.6, startAt + 0.01);
  gain.gain.setValueAtTime(0.6, startAt + dur - 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(startAt);
  osc.stop(startAt + dur + 0.02);
  const entry = { osc, startAt };
  scheduled.push(entry);
  osc.onended = () => {
    scheduled = scheduled.filter((s) => s !== entry);
  };
}

function schedulePattern(c: AudioContext, kind: ToneKind, startAt: number) {
  let t = startAt;
  for (const p of PATTERNS[kind]) {
    scheduleTone(c, p.freq, p.dur, t);
    t += p.dur + (p.gap ?? 0);
  }
}

/** Ton sofort abspielen. */
export function playNow(kind: ToneKind) {
  const c = ensureContext();
  if (!c) return;
  try {
    schedulePattern(c, kind, c.currentTime + 0.02);
  } catch {
    /* Ton ist optional */
  }
}

/** Noch nicht gestartete Töne verwerfen. */
export function cancelScheduled() {
  if (!ctx) return;
  const limit = ctx.currentTime + 0.02;
  for (const s of scheduled) {
    if (s.startAt > limit) {
      try {
        s.osc.stop();
        s.osc.disconnect();
      } catch {
        /* schon beendet */
      }
    }
  }
  scheduled = scheduled.filter((s) => s.startAt <= limit);
}

/**
 * Plant alle kommenden Töne eines Timers im Voraus auf der Audio-Uhr.
 * So kommen sie pünktlich, auch wenn die App kurz ruckelt.
 */
export function scheduleSounds(events: SoundEvent[]) {
  cancelScheduled();
  const c = ensureContext();
  if (!c || events.length === 0) return;
  const nowMs = Date.now();
  try {
    for (const e of events) schedulePattern(c, e.kind, c.currentTime + Math.max(0, (e.at - nowMs) / 1000));
  } catch {
    /* Ton ist optional */
  }
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* auf dem iPhone nicht verfügbar */
  }
}
