export const FILLER_REGEX = /\b(um+|uh+|like|you know|actually|basically|so yeah)\b/gi;

export interface LiveAudioSnapshot {
  isRecording: boolean;
  transcript: string;
  interimTranscript: string;
  durationSec: number;
  wordCount: number;
  wpm: number;
  fillerCount: number;
  fillerPerMin: number;
  rmsLevel: number;
  audioUrl: string | null;
  audioBlob: Blob | null;
  error: string | null;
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

function getSpeechRecCtor(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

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
  private finalTranscript = '';
  private interimTranscript = '';
  private rmsLevel = 0;
  private audioUrl: string | null = null;
  private audioBlob: Blob | null = null;
  private error: string | null = null;
  private onUpdate: (snap: LiveAudioSnapshot) => void;

  constructor(onUpdate: (snap: LiveAudioSnapshot) => void) {
    this.onUpdate = onUpdate;
  }

  public async start(lang: 'en-US' | 'hi-IN' = 'en-US'): Promise<void> {
    this.stop();
    this.revokeUrl();

    this.finalTranscript = '';
    this.interimTranscript = '';
    this.rmsLevel = 0;
    this.chunks = [];
    this.audioBlob = null;
    this.error = null;
    this.startTimeMs = Date.now();
    this.isRecording = true;

    const Ctor = getSpeechRecCtor();
    if (Ctor) {
      try {
        const rec = new Ctor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = lang;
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
            this.error = 'Microphone permission declined.';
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
        // timer still runs
      }
    }

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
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
              this.audioBlob = blob;
              this.revokeUrl();
              this.audioUrl = URL.createObjectURL(blob);
              this.emit();
            }
          };
          mr.start(500);
          this.mediaRecorder = mr;
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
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
        this.error = 'Mic audio unavailable — timer & manual pacing remain active.';
      }
    }

    this.timerId = window.setInterval(() => {
      if (this.isRecording) this.emit();
    }, 250);

    this.emit();
  }

  public stop(): LiveAudioSnapshot {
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

    const snap = this.buildSnapshot();
    this.onUpdate(snap);
    return snap;
  }

  public dispose(): void {
    this.stop();
    this.revokeUrl();
  }

  private revokeUrl(): void {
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
    const wordCount = combined ? combined.split(/\s+/).filter(Boolean).length : 0;
    const mins = Math.max(durationSec / 60, 1 / 60);
    const wpm = durationSec >= 2 && wordCount > 0 ? Math.round(wordCount / mins) : 0;
    const fillerCount = (combined.match(FILLER_REGEX) ?? []).length;
    const fillerPerMin =
      durationSec >= 3 ? Number((fillerCount / mins).toFixed(1)) : 0;

    return {
      isRecording: this.isRecording,
      transcript: this.finalTranscript,
      interimTranscript: this.interimTranscript,
      durationSec,
      wordCount,
      wpm,
      fillerCount,
      fillerPerMin,
      rmsLevel: this.rmsLevel,
      audioUrl: this.audioUrl,
      audioBlob: this.audioBlob,
      error: this.error,
    };
  }

  private emit(): void {
    this.onUpdate(this.buildSnapshot());
  }
}

export function speakText(
  text: string,
  options: {
    lang?: 'en-US' | 'hi-IN';
    rate?: number;
    muted?: boolean;
    onEnd?: () => void;
  } = {}
): void {
  if (
    options.muted ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window)
  ) {
    options.onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = options.lang ?? 'en-US';
    utter.rate = options.rate ?? 1.0;
    utter.onend = () => options.onEnd?.();
    utter.onerror = () => options.onEnd?.();
    window.speechSynthesis.speak(utter);
  } catch {
    options.onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
