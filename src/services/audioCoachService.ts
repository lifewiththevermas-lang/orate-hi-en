export const FILLER_REGEX =
  /\b(um+|uh+|like|actually|basically|you know|so)\b/gi;

export interface LiveAudioSnapshot {
  isRecording: boolean;
  sttSupported: boolean;
  transcript: string;
  interimTranscript: string;
  durationSec: number;
  wordCount: number;
  wpm: number;
  fillerCount: number;
  rmsLevel: number;
  audioUrl: string | null;
  error: string | null;
}

export function computeSpeechMetrics(
  text: string,
  durationSec: number
): { wordCount: number; wpm: number; fillerCount: number } {
  const clean = text.trim();
  const wordCount = clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  const mins = Math.max(durationSec / 60, 1 / 60);
  const wpm = durationSec >= 2 && wordCount > 0 ? Math.round(wordCount / mins) : 0;
  const fillerCount = (clean.match(FILLER_REGEX) ?? []).length;
  return { wordCount, wpm, fillerCount };
}

interface SpeechRecAlt {
  transcript: string;
}
interface SpeechRecRes {
  isFinal: boolean;
  0: SpeechRecAlt;
}
interface SpeechRecEvent {
  resultIndex: number;
  results: { length: number; [i: number]: SpeechRecRes };
}
interface SpeechRecErr {
  error: string;
}
interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecEvent) => void) | null;
  onerror: ((ev: SpeechRecErr) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecCtor = new () => SpeechRecLike;

export function getSpeechRecCtor(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecCtor());
}

/**
 * Lightweight voice dictation helper for Draft & Pushback textareas.
 */
export class VoiceDictationController {
  private rec: SpeechRecLike | null = null;
  private active = false;

  public start(
    onText: (appendedFinal: string, interim: string) => void,
    onStateChange: (listening: boolean, error?: string) => void
  ): void {
    this.stop();
    const Ctor = getSpeechRecCtor();
    if (!Ctor) {
      onStateChange(
        false,
        'Browser speech dictation unavailable — type or paste directly.'
      );
      return;
    }

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      this.active = true;
      rec.onresult = (ev) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          const piece = r[0]?.transcript ?? '';
          if (r.isFinal) {
            finalChunk = `${finalChunk} ${piece}`.trim();
          } else {
            interimChunk += piece;
          }
        }
        onText(finalChunk, interimChunk.trim());
      };
      rec.onerror = (ev) => {
        this.active = false;
        onStateChange(
          false,
          ev.error === 'not-allowed'
            ? 'Microphone permission declined.'
            : 'Voice dictation paused.'
        );
      };
      rec.onend = () => {
        if (this.active) {
          this.active = false;
          onStateChange(false);
        }
      };
      rec.start();
      this.rec = rec;
      onStateChange(true);
    } catch {
      this.active = false;
      onStateChange(false, 'Could not start voice dictation.');
    }
  }

  public stop(): void {
    this.active = false;
    if (this.rec) {
      try {
        this.rec.onend = null;
        this.rec.stop();
      } catch {
        // ignore
      }
      this.rec = null;
    }
  }
}

/**
 * Full Speaking Recorder (MediaRecorder audio + SpeechRecognition live transcript)
 * with strict MediaStreamTrack.stop() cleanup on stop, tab switch, and unmount.
 */
export class AudioCoachRecorder {
  private recognition: SpeechRecLike | null = null;
  private stream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private timerId: number | null = null;

  private isRecording = false;
  private startTimeMs = 0;
  private maxDurationSec = 0;
  private finalTranscript = '';
  private interimTranscript = '';
  private rmsLevel = 0;
  private audioUrl: string | null = null;
  private error: string | null = null;
  private onUpdate: (snap: LiveAudioSnapshot) => void;
  private onAutoStop?: (snap: LiveAudioSnapshot) => void;

  constructor(
    onUpdate: (snap: LiveAudioSnapshot) => void,
    onAutoStop?: (snap: LiveAudioSnapshot) => void
  ) {
    this.onUpdate = onUpdate;
    this.onAutoStop = onAutoStop;
  }

  public async start(maxDurationSec = 60, preservePreviousUrl = false): Promise<void> {
    this.stopTracksOnly();
    if (!preservePreviousUrl) {
      this.revokeUrl();
    }

    this.finalTranscript = '';
    this.interimTranscript = '';
    this.rmsLevel = 0;
    this.chunks = [];
    this.error = null;
    this.maxDurationSec = maxDurationSec;
    this.startTimeMs = Date.now();
    this.isRecording = true;

    const Ctor = getSpeechRecCtor();
    if (Ctor) {
      try {
        const rec = new Ctor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';
        rec.onresult = (ev) => {
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            const piece = r[0]?.transcript ?? '';
            if (r.isFinal) {
              this.finalTranscript = `${this.finalTranscript} ${piece}`.trim();
            } else {
              interim += piece;
            }
          }
          this.interimTranscript = interim.trim();
          this.emit();
        };
        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed') {
            this.error = 'Microphone permission declined — edit transcript manually below.';
          }
          this.emit();
        };
        rec.onend = () => {
          if (this.isRecording) {
            try {
              rec.start();
            } catch {
              // ignore
            }
          }
        };
        rec.start();
        this.recognition = rec;
      } catch {
        // fallback editable transcript handles non-STT browsers
      }
    }

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
          video: false,
        });

        if (typeof MediaRecorder !== 'undefined') {
          const preferred = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/mp4')
              ? 'audio/mp4'
              : '';
          const mr = new MediaRecorder(this.stream, {
            audioBitsPerSecond: 32000,
            ...(preferred ? { mimeType: preferred } : {}),
          });
          mr.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) this.chunks.push(e.data);
          };
          mr.onstop = () => {
            if (this.chunks.length > 0) {
              const blob = new Blob(this.chunks, {
                type: mr.mimeType || 'audio/webm',
              });
              this.audioUrl = URL.createObjectURL(blob);
              this.emit();
            }
          };
          mr.start(350);
          this.mediaRecorder = mr;
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
          const src = this.audioCtx.createMediaStreamSource(this.stream);
          this.analyser = this.audioCtx.createAnalyser();
          this.analyser.fftSize = 256;
          src.connect(this.analyser);
          this.pollRms();
        }
      } catch {
        this.error =
          'Microphone audio unavailable — timer & editable transcript remain active.';
      }
    }

    this.timerId = window.setInterval(() => {
      if (!this.isRecording) return;
      const elapsed = Math.round((Date.now() - this.startTimeMs) / 1000);
      if (this.maxDurationSec > 0 && elapsed >= this.maxDurationSec) {
        const finalSnap = this.stop();
        this.onAutoStop?.(finalSnap);
        return;
      }
      this.emit();
    }, 250);

    this.emit();
  }

  private stopTracksOnly(): void {
    this.isRecording = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.mediaRecorder = null;

    // Strict MediaStreamTrack.stop() cleanup
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      this.stream = null;
    }
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
    }
    this.analyser = null;
    this.rmsLevel = 0;
  }

  public stop(): LiveAudioSnapshot {
    this.stopTracksOnly();
    if (this.interimTranscript) {
      this.finalTranscript = `${this.finalTranscript} ${this.interimTranscript}`.trim();
      this.interimTranscript = '';
    }
    const snap = this.buildSnapshot();
    this.onUpdate(snap);
    return snap;
  }

  public dispose(keepAudioUrl = false): void {
    this.stopTracksOnly();
    if (!keepAudioUrl) {
      this.revokeUrl();
    }
  }

  public revokeUrl(): void {
    if (this.audioUrl) {
      try {
        URL.revokeObjectURL(this.audioUrl);
      } catch {
        // ignore
      }
      this.audioUrl = null;
    }
  }

  private pollRms(): void {
    if (!this.isRecording || !this.analyser) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteTimeDomainData(data);
    let sumSq = 0;
    for (let i = 0; i < data.length; i++) {
      const n = (data[i] - 128) / 128;
      sumSq += n * n;
    }
    this.rmsLevel = Math.min(1, Math.sqrt(sumSq / data.length) * 3.2);
    this.rafId = requestAnimationFrame(() => this.pollRms());
  }

  private buildSnapshot(): LiveAudioSnapshot {
    const durationSec =
      this.startTimeMs > 0
        ? Math.max(0, Math.round((Date.now() - this.startTimeMs) / 1000))
        : 0;
    const combined = `${this.finalTranscript} ${this.interimTranscript}`.trim();
    const { wordCount, wpm, fillerCount } = computeSpeechMetrics(
      combined,
      durationSec
    );

    return {
      isRecording: this.isRecording,
      sttSupported: isSpeechRecognitionSupported(),
      transcript: this.finalTranscript,
      interimTranscript: this.interimTranscript,
      durationSec,
      wordCount,
      wpm,
      fillerCount,
      rmsLevel: this.rmsLevel,
      audioUrl: this.audioUrl,
      error: this.error,
    };
  }

  private emit(): void {
    this.onUpdate(this.buildSnapshot());
  }
}
