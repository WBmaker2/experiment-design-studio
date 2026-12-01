export type SpeechState = 'idle' | 'playing' | 'paused';

export interface SpeechSnapshot {
  state: SpeechState;
  id: string | null;
}

const IDLE: SpeechSnapshot = { state: 'idle', id: null };
let snapshot: SpeechSnapshot = IDLE;
let activeId: string | null = null;
let queue: string[] = [];
let generation = 0;
const listeners = new Set<() => void>();

function emit(next: SpeechSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export function subscribeSpeech(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function speechSnapshot(): SpeechSnapshot {
  return snapshot;
}

export function speechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function pickKoreanVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang.toLowerCase().startsWith('ko')) ??
    voices.find((voice) => voice.lang.toLowerCase().includes('korean')) ??
    null
  );
}

function chunkText(text: string): string[] {
  const clean = text
    .replace(/[#*_`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?。？！]+[.!?。？！]?/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    const next = `${current} ${sentence}`.trim();
    if (next.length > 180 && current) {
      chunks.push(current);
      current = sentence.trim();
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function speakNext(id: string, token: number) {
  if (token !== generation || activeId !== id) return;
  const next = queue.shift();
  if (!next) {
    activeId = null;
    emit(IDLE);
    return;
  }
  const utterance = new SpeechSynthesisUtterance(next);
  utterance.lang = 'ko-KR';
  utterance.rate = 0.95;
  utterance.pitch = 1;
  const voice = pickKoreanVoice();
  if (voice) utterance.voice = voice;
  utterance.onend = () => speakNext(id, token);
  utterance.onerror = () => {
    if (token === generation && activeId === id) {
      activeId = null;
      emit(IDLE);
    }
  };
  window.speechSynthesis.speak(utterance);
}

export function toggleSpeech(id: string, text: string): void {
  if (!speechSupported()) return;
  if (activeId === id) {
    if (snapshot.state === 'playing') {
      window.speechSynthesis.pause();
      emit({ state: 'paused', id });
    } else if (snapshot.state === 'paused') {
      window.speechSynthesis.resume();
      emit({ state: 'playing', id });
    }
    return;
  }
  stopSpeech();
  const chunks = chunkText(text);
  if (!chunks.length) return;
  generation += 1;
  const token = generation;
  activeId = id;
  queue = chunks;
  emit({ state: 'playing', id });
  // Chrome can drop the first utterance if speak() follows cancel() immediately.
  window.setTimeout(() => speakNext(id, token), 30);
}

export function stopSpeech(): void {
  generation += 1;
  queue = [];
  activeId = null;
  if (speechSupported()) window.speechSynthesis.cancel();
  if (snapshot.state !== 'idle' || snapshot.id !== null) emit(IDLE);
}

export function stopSpeechFor(id: string): void {
  if (activeId === id) stopSpeech();
}
