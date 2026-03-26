import { CreateSessionMode } from "@workspace/api-client-react";
import { MODES } from "./waveEngine";

export class SoundEngine {
  private audioCtx: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private analyzer: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;

  async startMic(): Promise<boolean> {
    try {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaStream = stream;

      const source = this.audioCtx.createMediaStreamSource(stream);
      this.analyzer = this.audioCtx.createAnalyser();
      this.analyzer.fftSize = 256;
      this.analyzer.smoothingTimeConstant = 0.5; // let BreathDetector do the smoothing
      source.connect(this.analyzer);

      return true;
    } catch (err) {
      console.error("Microphone access failed:", err);
      return false;
    }
  }

  startOscillator(mode: CreateSessionMode) {
    if (!this.audioCtx) return;

    if (this.oscillator) {
      this.oscillator.stop();
      this.oscillator.disconnect();
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
    }

    this.oscillator = this.audioCtx.createOscillator();
    this.gainNode = this.audioCtx.createGain();

    const cfg = MODES[mode];
    this.oscillator.type = 'sine';
    this.oscillator.frequency.value = cfg.baseHz;
    this.gainNode.gain.value = 0;

    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.audioCtx.destination);
    this.oscillator.start();
  }

  stopOscillator() {
    if (this.oscillator) {
      try { this.oscillator.stop(); } catch {}
      this.oscillator.disconnect();
      this.oscillator = null;
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
  }

  stopMic() {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => t.stop());
      this.mediaStream = null;
    }
    this.analyzer = null;
    this.stopOscillator();
  }

  /**
   * Get raw amplitude [0..1] from mic.
   */
  getRawAmplitude(): number {
    if (!this.analyzer) return 0;
    const data = new Uint8Array(this.analyzer.frequencyBinCount);
    this.analyzer.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    return Math.min(1, (sum / data.length) / 96);
  }

  /**
   * Update oscillator pitch & gain based on amplitude.
   * frequency = baseFrequency + (amplitude * 200)
   */
  updateSonification(amplitude: number, mode: CreateSessionMode, enabled: boolean) {
    if (!this.audioCtx || !this.oscillator || !this.gainNode) return;
    const now = this.audioCtx.currentTime;
    const cfg = MODES[mode];

    if (!enabled) {
      this.gainNode.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    const targetFreq = cfg.baseHz + amplitude * 200;
    const targetGain = Math.min(0.25, amplitude * 0.3 + 0.05);

    this.oscillator.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.gainNode.gain.setTargetAtTime(targetGain, now, 0.08);
  }
}
