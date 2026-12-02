// Web Audio API Synthesizer for educational classroom experience

class SoundEffects {
  private ctx: AudioContext | null = null;
  private wheelSpinTimers: number[] = [];
  public enabled: boolean = true;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Soft button click sound
  playClick() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // ignore
    }
  }

  // Wheel / Dice tick sound
  playTick(pitchMultiplier = 1) {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const startFreq = Math.max(260, 780 * pitchMultiplier);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 0.42, ctx.currentTime + 0.036);

      gain.gain.setValueAtTime(0.24, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.042);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.045);
    } catch {
      // ignore
    }
  }

  // Cancel any in-flight wheel spin tick sounds
  stopWheelSpin() {
    if (typeof window === 'undefined') return;
    this.wheelSpinTimers.forEach((id) => window.clearTimeout(id));
    this.wheelSpinTimers = [];
  }

  // Realistic decelerating prize-wheel peg clicks synchronized with the 3.2s CSS spin curve
  playWheelSpin(durationMs = 3200) {
    this.stopWheelSpin();
    if (!this.enabled || typeof window === 'undefined') return;
    try {
      const ctx = this.getContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      // Compute nonlinear peg intervals that start fast (~48ms) and slow down smoothly to (~330ms)
      const timestamps: number[] = [];
      let elapsed = 0;
      while (elapsed < durationMs - 140) {
        timestamps.push(elapsed);
        const progress = elapsed / durationMs;
        const step = 48 + Math.pow(progress, 2.15) * 310;
        elapsed += step;
      }

      const total = Math.max(1, timestamps.length);
      timestamps.forEach((ms, idx) => {
        const pitch = 1.2 - (idx / total) * 0.42;
        const id = window.setTimeout(() => {
          this.playTick(pitch);
        }, Math.round(ms));
        this.wheelSpinTimers.push(id);
      });
    } catch {
      // ignore
    }
  }

  // Drag and drop / tile snap sound
  playSnap() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(640, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // ignore
    }
  }

  // Dice roll rattle sound
  playDiceRoll() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const clicks = [0, 0.07, 0.14, 0.22, 0.31, 0.42];
      clicks.forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(280 + idx * 55, ctx.currentTime + offset);
        gain.gain.setValueAtTime(0.08, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.045);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.045);
      });
    } catch {
      // ignore
    }
  }

  // Treasure chest / box magical chime
  playChestOpen() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.06);
        gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.06 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.06);
        osc.stop(ctx.currentTime + i * 0.06 + 0.22);
      });
    } catch {
      // ignore
    }
  }

  // Success celebration fanfare (major chord arpeggio)
  playSuccess() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.08);

        gain.gain.setValueAtTime(0, ctx.currentTime + index * 0.08);
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + index * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + index * 0.08 + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + index * 0.08);
        osc.stop(ctx.currentTime + index * 0.08 + 0.25);
      });
    } catch {
      // ignore
    }
  }

  // Gentle encouraging error thud
  playError() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(130, ctx.currentTime + 0.2);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // ignore
    }
  }

  // Classroom applause sound ("صوت تصفيق") using multi-layered filtered noise bursts + bright cheer chord
  playApplause() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      // Create reusable 0.09s white-noise buffer
      const bufferLen = Math.floor(ctx.sampleRate * 0.09);
      const noiseBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Staggered realistic crowd clapping bursts over 1.35 seconds
      const clapOffsets = [
        0.0, 0.07, 0.13, 0.19, 0.25, 0.32, 0.38, 0.44, 0.51, 0.57,
        0.64, 0.71, 0.78, 0.86, 0.94, 1.03, 1.12, 1.22,
      ];

      clapOffsets.forEach((offset, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(950 + (idx % 5) * 260, ctx.currentTime + offset);
        filter.Q.setValueAtTime(1.4, ctx.currentTime + offset);

        const gain = ctx.createGain();
        const peak = idx < 12 ? 0.26 : 0.18 - (idx - 12) * 0.02;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.05, peak), ctx.currentTime + offset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.085);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        src.start(ctx.currentTime + offset);
        src.stop(ctx.currentTime + offset + 0.09);
      });

      // Warm celebratory sparkle chime underneath
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.05);
        gain.gain.setValueAtTime(0.09, ctx.currentTime + i * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.05);
        osc.stop(ctx.currentTime + 0.58);
      });
    } catch {
      // ignore
    }
  }

  // Sympathetic sad / loss sound ("صوت حزن / خسارة") — classic descending wah-wah-waaaah
  playLoss() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const steps = [
        { freqStart: 349.23, freqEnd: 335, start: 0.0, dur: 0.24 }, // F4
        { freqStart: 329.63, freqEnd: 315, start: 0.26, dur: 0.24 }, // E4
        { freqStart: 311.13, freqEnd: 296, start: 0.52, dur: 0.24 }, // Eb4
        { freqStart: 293.66, freqEnd: 225, start: 0.78, dur: 0.65 }, // D4 -> droop
      ];

      steps.forEach((step) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(step.freqStart, ctx.currentTime + step.start);
        osc.frequency.linearRampToValueAtTime(step.freqEnd, ctx.currentTime + step.start + step.dur);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(850, ctx.currentTime + step.start);
        filter.frequency.linearRampToValueAtTime(420, ctx.currentTime + step.start + step.dur);

        gain.gain.setValueAtTime(0.001, ctx.currentTime + step.start);
        gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + step.start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + step.start + step.dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + step.start);
        osc.stop(ctx.currentTime + step.start + step.dur + 0.02);
      });
    } catch {
      // ignore
    }
  }

  // Train chug + cheerful steam whistle ("تحرك القطار")
  playTrainMove() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      // 1. Dual-tone steam train whistle: Choo-Choo!
      const whistlePairs = [
        { start: 0.0, dur: 0.22 },
        { start: 0.28, dur: 0.35 },
      ];
      whistlePairs.forEach((w) => {
        [587.33, 739.99].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, ctx.currentTime + w.start);
          gain.gain.setValueAtTime(0.001, ctx.currentTime + w.start);
          gain.gain.linearRampToValueAtTime(0.13, ctx.currentTime + w.start + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + w.start + w.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + w.start);
          osc.stop(ctx.currentTime + w.start + w.dur + 0.02);
        });
      });

      // 2. Rhythmic steam-engine chug-chug noise bursts
      const chugLen = Math.floor(ctx.sampleRate * 0.08);
      const buf = ctx.createBuffer(1, chugLen, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < chugLen; i++) {
        ch[i] = Math.random() * 2 - 1;
      }

      const chugs = [0.42, 0.56, 0.70, 0.84, 0.98];
      chugs.forEach((offset) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(620, ctx.currentTime + offset);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.08);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(ctx.currentTime + offset);
        src.stop(ctx.currentTime + offset + 0.08);
      });
    } catch {
      // ignore
    }
  }

  // Final victory trumpet / grand fanfare
  playVictory() {
    if (!this.enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const melody = [
        { f: 523.25, t: 0, d: 0.15 },
        { f: 659.25, t: 0.15, d: 0.15 },
        { f: 783.99, t: 0.3, d: 0.15 },
        { f: 1046.5, t: 0.45, d: 0.45 },
      ];
      melody.forEach((item) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(item.f, ctx.currentTime + item.t);

        gain.gain.setValueAtTime(0.2, ctx.currentTime + item.t);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + item.t + item.d);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + item.t);
        osc.stop(ctx.currentTime + item.t + item.d);
      });
    } catch {
      // ignore
    }
  }

  // Pronounce Arabic word or letter using speech synthesis if available
  speakArabic(text: string) {
    if (!this.enabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ar-SA';
      utterance.rate = 0.85; // Slightly slower for clear learning
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore
    }
  }
}

export const sound = new SoundEffects();
