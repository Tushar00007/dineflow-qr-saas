import { Injectable, signal } from '@angular/core';
import { Order, ServiceRequest, SupportedLanguage } from '../models/types';

const VOICE_ENABLED_KEY = 'dineflow_voice_enabled';
const VOICE_LANG_KEY = 'dineflow_voice_lang';

@Injectable({ providedIn: 'root' })
export class VoiceAlertService {
  readonly enabled = signal<boolean>(localStorage.getItem(VOICE_ENABLED_KEY) !== 'false');
  readonly voiceLang = signal<SupportedLanguage>(
    (localStorage.getItem(VOICE_LANG_KEY) as SupportedLanguage) || 'en'
  );
  readonly audioUnlocked = signal<boolean>(false);

  private audioCtx: AudioContext | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockOnce = () => {
        this.unlockAudio();
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
      };
      window.addEventListener('pointerdown', unlockOnce, { once: true });
      window.addEventListener('keydown', unlockOnce, { once: true });
    }
  }

  toggleEnabled(): void {
    const next = !this.enabled();
    this.enabled.set(next);
    localStorage.setItem(VOICE_ENABLED_KEY, String(next));
    if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    } else if (next) {
      this.unlockAudio();
    }
  }

  setVoiceLang(lang: SupportedLanguage): void {
    this.voiceLang.set(lang);
    localStorage.setItem(VOICE_LANG_KEY, lang);
  }

  unlockAudio(): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        if (!this.audioCtx) {
          this.audioCtx = new AudioCtx();
        }
        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }
        this.audioUnlocked.set(true);
      }
    } catch {
      // Ignore if AudioContext unavailable (e.g. unit test jsdom)
    }
  }

  playChime(): void {
    if (!this.enabled()) return;
    try {
      this.unlockAudio();
      if (!this.audioCtx) return;
      const now = this.audioCtx.currentTime;

      const playTone = (freq: number, start: number, duration: number) => {
        if (!this.audioCtx) return;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.24, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      playTone(880, now, 0.22);
      playTone(1174.66, now + 0.16, 0.35);
    } catch {
      // Ignore audio errors
    }
  }

  speakText(text: string, interrupt = false): void {
    if (!this.enabled()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      const synth = window.speechSynthesis;
      if (interrupt) {
        synth.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices();
      const targetLang = this.voiceLang();
      const preferredCodes =
        targetLang === 'mr'
          ? ['mr-IN', 'mr', 'hi-IN', 'en-IN', 'en']
          : targetLang === 'hi'
            ? ['hi-IN', 'hi', 'en-IN', 'en']
            : ['en-IN', 'en-US', 'en-GB', 'en'];

      let chosenVoice: SpeechSynthesisVoice | undefined;
      for (const code of preferredCodes) {
        chosenVoice = voices.find((v) => v.lang.toLowerCase().startsWith(code.toLowerCase()));
        if (chosenVoice) break;
      }

      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      } else {
        utterance.lang = targetLang === 'mr' ? 'mr-IN' : targetLang === 'hi' ? 'hi-IN' : 'en-IN';
      }

      utterance.rate = 0.96;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      synth.speak(utterance);
    } catch {
      // Ignore TTS errors in unsupported environments
    }
  }

  formatOrderSpeech(order: Order): string {
    const itemsText = (order.items || [])
      .map((i) => `${i.quantity} ${i.item_name_snapshot}`)
      .join(', ');
    const note = order.special_instructions ? ` Note: ${order.special_instructions}.` : '';
    const lang = this.voiceLang();

    if (lang === 'mr') {
      return `नवीन ऑर्डर! टेबल ${order.table_number}. ${itemsText}.${note}`;
    }
    if (lang === 'hi') {
      return `नया ऑर्डर! टेबल ${order.table_number}. ${itemsText}.${note}`;
    }
    return `New order for Table ${order.table_number}. ${itemsText}.${note}`;
  }

  announceOrder(order: Order, interrupt = false): void {
    if (!this.enabled()) return;
    this.playChime();
    const message = this.formatOrderSpeech(order);
    setTimeout(() => this.speakText(message, interrupt), 280);
  }

  announceServiceRequest(req: ServiceRequest): void {
    if (!this.enabled()) return;
    this.playChime();
    const labelMap: Record<string, string> = {
      water_bottle: 'Water Bottle',
      table_cleaning: 'Table Cleaning',
      call_waiter: 'Waiter Assistance',
      request_bill: 'Bill Request'
    };
    const label = labelMap[req.request_type] || req.request_type.replace('_', ' ');
    const text = `Table ${req.table_number || ''} requests ${label}.`;
    setTimeout(() => this.speakText(text, false), 280);
  }

  testVoice(): void {
    this.unlockAudio();
    this.playChime();
    const lang = this.voiceLang();
    const sample =
      lang === 'mr'
        ? 'नमस्कार! किचन ऑर्डर व्हॉइस अलर्ट सुरू आहे. टेबल टी ०१ साठी २ पनीर टिक्का.'
        : lang === 'hi'
          ? 'नमस्ते! किचन ऑर्डर वॉइस अलर्ट चालू है। टेबल टी ०१ के लिए २ पनीर टिक्का।'
          : 'Voice alerts active. Sample announcement: New order for Table T-01, 2 Smoked Paneer Tikka.';
    setTimeout(() => this.speakText(sample, true), 260);
  }
}
