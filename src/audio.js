class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.noteIdx = 0;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur = 0.14, type = "sine", vol = 0.14, slideTo = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playJump() {
    this.tone(360, 0.16, "triangle", 0.16, 680);
  }

  playFlyPuff() {
    this.tone(520, 0.09, "sine", 0.07, 740);
  }

  playCupcake() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.14, "triangle", 0.14, null, i * 0.055));
  }

  playStar() {
    this.tone(880, 0.1, "sine", 0.12, 1175);
  }

  playCrossingClear() {
    this.tone(659.25, 0.1, "triangle", 0.14, null, 0);
    this.tone(987.77, 0.16, "triangle", 0.14, null, 0.07);
  }

  playWhistle() {
    // Clássico "Chu-Chu!" alegre
    this.tone(587.33, 0.16, "triangle", 0.16, 622, 0);
    this.tone(440, 0.16, "sine", 0.1, 466, 0);
    this.tone(587.33, 0.26, "triangle", 0.17, 659, 0.2);
    this.tone(440, 0.26, "sine", 0.11, 494, 0.2);
  }

  playRainbow() {
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.14, "sine", 0.12, null, i * 0.045));
  }

  playBonk() {
    this.tone(280, 0.2, "sine", 0.16, 140);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.3, 0.45, 0.58];
    notes.forEach((f, i) => this.tone(f, 0.22, "triangle", 0.16, null, delays[i]));
  }

  startMusic() {
    this.stopMusic();
    if (this.muted) return;
    const melody = [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33];
    this.musicTimer = window.setInterval(() => {
      if (this.muted) return;
      const f = melody[this.noteIdx % melody.length];
      this.tone(f, 0.24, "sine", 0.035);
      this.noteIdx++;
    }, 360);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusic();
    }
    return this.muted;
  }
}

export const sound = new SoundEngine();
