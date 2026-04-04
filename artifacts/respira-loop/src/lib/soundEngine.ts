/**
 * soundEngine.ts  (frontend/lib)
 * ───────────────────────────────
 * Web Audio API engine for breath-driven sonification.
 *
 * ARCHITECTURE
 *   Mic pipeline:   mic → bandpass filter → analyser
 *   Sound pipeline: [oscillators] → lowpass filter → masterGain → speakers
 *
 * WHERE TO EDIT
 *   • Per-mode frequencies, wave types, LFO rates  →  src/lib/soundModes.ts
 *     // EDIT SOUND HERE
 *   • Smoothing / fade-out timings                 →  this file, updateSonification()
 *   • Mic filter settings                          →  src/config/appConfig.ts (audio section)
 *
 * SOUND LAYERS (stacked per session)
 *   Layer 1 – Breath oscillator  : pitch tracks user amplitude
 *   Layer 2 – Harmonic oscillator: perfect fifth above Layer 1, lower volume
 *   Layer 3 – Ambient background : mode-specific drone / noise (see soundModes.ts)
 */

import { CreateSessionMode } from "@workspace/api-client-react";
import { MODES } from "./waveEngine";
import { SOUND_MODES } from "./soundModes"; // EDIT SOUND HERE — mode params live there

interface AmbientLayer {
  osc: OscillatorNode;
  gain: GainNode;
  lfo?: OscillatorNode;
  lfoGain?: GainNode;
}

interface HarmonicLayer {
  osc: OscillatorNode;
  gain: GainNode;
}

export class SoundEngine {
  private audioCtx:     AudioContext | null = null;
  private analyzer:     AnalyserNode | null = null;
  private mediaStream:  MediaStream  | null = null;

  // Mic pipeline nodes
  private micBandpass:  BiquadFilterNode | null = null;

  // Output pipeline nodes
  private masterGain:   GainNode          | null = null;
  private outputFilter: BiquadFilterNode  | null = null;

  // Sound layers
  private breathOsc:   OscillatorNode      | null = null;
  private breathGain:  GainNode            | null = null;
  private harmonic:    HarmonicLayer       | null = null;
  private ambient:     AmbientLayer        | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseGain:   GainNode            | null = null;

  // Smooth-transition state
  private currentVolume = 0;
  private currentPitch  = 0;

  private getCtx(): AudioContext {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return this.audioCtx;
  }

  // ── Microphone ──────────────────────────────────────────────────────────────

  async startMic(): Promise<boolean> {
    try {
      const ctx = this.getCtx();
      if (ctx.state === 'suspended') await ctx.resume();

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaStream = stream;
      const source     = ctx.createMediaStreamSource(stream);

      // Bandpass filter — isolates breath frequencies (~100–800 Hz)
      // EDIT: frequency and Q values → src/config/appConfig.ts (audio.micBandpassHz)
      this.micBandpass = ctx.createBiquadFilter();
      this.micBandpass.type = 'bandpass';
      this.micBandpass.frequency.value = 600;
      this.micBandpass.Q.value = 1;

      this.analyzer = ctx.createAnalyser();
      this.analyzer.fftSize = 512;
      this.analyzer.smoothingTimeConstant = 0.4;

      source.connect(this.micBandpass);
      this.micBandpass.connect(this.analyzer);

      console.log('[RespiraLoop] Microphone started. Pipeline: mic → bandpass(600Hz) → analyser');
      return true;
    } catch (err) {
      console.error('[RespiraLoop] Microphone access failed:', err);
      return false;
    }
  }

  getRawAmplitude(): number {
    if (!this.analyzer) return 0;
    const data = new Uint8Array(this.analyzer.frequencyBinCount);
    this.analyzer.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    return Math.min(1, (sum / data.length) / 80);
  }

  stopMic() {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => t.stop());
      this.mediaStream = null;
    }
    this.micBandpass?.disconnect();
    this.micBandpass = null;
    this.analyzer    = null;
  }

  // ── Sound Layers ────────────────────────────────────────────────────────────

  /**
   * Start all sound layers for the given mode.
   * Parameters are loaded from soundModes.ts.
   * // EDIT SOUND HERE — go to soundModes.ts to change mode parameters
   */
  startOscillator(mode: CreateSessionMode) {
    const ctx = this.getCtx();
    const waveCfg = MODES[mode];
    const sm      = SOUND_MODES[mode]; // EDIT SOUND HERE

    this._teardownSoundLayers();

    console.log(`[RespiraLoop] Sound engine started for mode: "${mode}" — ${sm?.description ?? 'no description'}`);

    // Output lowpass filter + master gain
    this.outputFilter = ctx.createBiquadFilter();
    this.outputFilter.type = 'lowpass';
    this.outputFilter.frequency.value = sm?.outputLpHz ?? 800; // from soundModes.ts

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;

    this.outputFilter.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Layer 1: Breath modulation oscillator (pitch follows amplitude)
    const breathHz = sm?.breathHz ?? waveCfg.baseHz;
    this.breathOsc  = ctx.createOscillator();
    this.breathGain = ctx.createGain();
    this.breathOsc.type = 'sine';
    this.breathOsc.frequency.value = breathHz;
    this.breathGain.gain.value = 0;
    this.breathOsc.connect(this.breathGain);
    this.breathGain.connect(this.outputFilter);
    this.breathOsc.start();

    // Layer 2: Harmonic (perfect fifth above, lower volume)
    const harmOsc  = ctx.createOscillator();
    const harmGain = ctx.createGain();
    harmOsc.type = 'sine';
    harmOsc.frequency.value = breathHz * 1.5;
    harmGain.gain.value = 0;
    harmOsc.connect(harmGain);
    harmGain.connect(this.outputFilter);
    harmOsc.start();
    this.harmonic = { osc: harmOsc, gain: harmGain };

    // Layer 3: Mode-specific ambient (driven by soundModes.ts config)
    this._startAmbientLayer(ctx, mode);

    this.currentPitch  = breathHz;
    this.currentVolume = 0;
  }

  /**
   * Build the ambient background layer from soundModes.ts config.
   * // EDIT SOUND HERE — change SOUND_MODES in soundModes.ts
   */
  private _startAmbientLayer(ctx: AudioContext, mode: CreateSessionMode) {
    const sm = SOUND_MODES[mode];
    if (!sm) return;

    const ambOsc  = ctx.createOscillator();
    const ambGain = ctx.createGain();
    ambGain.gain.value = 0;

    // EDIT SOUND HERE — these values come from soundModes.ts
    ambOsc.type            = sm.ambientType;
    ambOsc.frequency.value = sm.ambientHz;

    if (sm.lfoRate > 0) {
      // LFO modulates the ambient gain for tremolo / breathing swell
      const lfo     = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = sm.lfoRate;
      lfoGain.gain.value  = sm.lfoDepth;
      lfo.connect(lfoGain);
      lfoGain.connect(ambGain.gain);
      lfo.start();
      this.ambient = { osc: ambOsc, gain: ambGain, lfo, lfoGain };
    } else {
      this.ambient = { osc: ambOsc, gain: ambGain };
    }

    // Optional filtered white noise (e.g. sleep/ocean, swimming/ocean)
    if (sm.noiseEnabled && sm.noiseBandHz !== undefined) {
      this._startNoiseLayer(ctx, sm.noiseBandHz, sm.noiseBandQ ?? 0.8);
    }

    ambOsc.connect(ambGain);
    ambGain.connect(this.outputFilter!);
    ambOsc.start();
  }

  /** Bandpass-filtered white noise for ocean/wind ambient layers. */
  private _startNoiseLayer(ctx: AudioContext, filterHz: number, filterQ: number) {
    const bufferSize  = ctx.sampleRate * 3;
    const buffer      = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data        = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noiseSource     = ctx.createBufferSource();
    noiseSource.buffer    = buffer;
    noiseSource.loop      = true;

    const noiseBp         = ctx.createBiquadFilter();
    noiseBp.type          = 'bandpass';
    noiseBp.frequency.value = filterHz;
    noiseBp.Q.value         = filterQ;

    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;

    noiseSource.connect(noiseBp);
    noiseBp.connect(this.noiseGain);
    this.noiseGain.connect(this.outputFilter!);
    noiseSource.start();
    this.noiseSource = noiseSource;
  }

  // ── Live Update (called every animation frame) ──────────────────────────────

  /**
   * Drive the sound from the current breath amplitude.
   *
   * Smooth transitions (prevents clicks):
   *   currentVolume = 0.9 * prev + 0.1 * target
   *   currentPitch  = 0.9 * prev + 0.1 * target
   *
   * Brightness modulation (inhale = brighter, exhale = darker):
   *   filter.frequency = 500 + amplitude * 1200
   *
   * // EDIT SOUND HERE — tune the formulas below
   */
  updateSonification(amplitude: number, mode: CreateSessionMode, enabled: boolean) {
    if (!this.audioCtx || !this.masterGain) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    if (!enabled) {
      this.masterGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }

    const sm       = SOUND_MODES[mode];
    const breathHz = sm?.breathHz ?? MODES[mode].baseHz;

    // Smooth volume and pitch transitions
    const targetVolume = Math.min(0.28, amplitude * 0.35 + 0.04);
    const targetPitch  = breathHz + amplitude * 200;
    this.currentVolume = 0.9 * this.currentVolume + 0.1 * targetVolume;
    this.currentPitch  = 0.9 * this.currentPitch  + 0.1 * targetPitch;

    // Breath oscillator
    this.breathOsc?.frequency.setTargetAtTime(this.currentPitch,       now, 0.06);
    this.breathGain?.gain.setTargetAtTime(this.currentVolume,           now, 0.06);

    // Harmonic layer (lower volume)
    this.harmonic?.osc.frequency.setTargetAtTime(this.currentPitch * 1.5, now, 0.08);
    this.harmonic?.gain.gain.setTargetAtTime(this.currentVolume * 0.3,    now, 0.08);

    // Ambient layer (lower volume)
    this.ambient?.gain.gain.setTargetAtTime(this.currentVolume * 0.5,   now, 0.12);

    // Noise layer
    this.noiseGain?.gain.setTargetAtTime(this.currentVolume * 0.4,      now, 0.12);

    // Lowpass filter brightness modulation:
    //   inhale (high amplitude) → brighter (higher cutoff)
    //   exhale (low amplitude)  → darker   (lower cutoff)
    const filterTarget = 500 + amplitude * 1200;
    this.outputFilter?.frequency.setTargetAtTime(filterTarget, now, 0.1);

    // Master volume on
    this.masterGain.gain.setTargetAtTime(1, now, 0.05);
  }

  // ── Teardown ─────────────────────────────────────────────────────────────────

  private _teardownSoundLayers() {
    const safeStop = (n: (AudioNode & { stop?: () => void }) | null) => {
      try { n?.stop?.(); } catch {}
      n?.disconnect();
    };

    safeStop(this.breathOsc);       this.breathOsc = null;
    this.breathGain?.disconnect();  this.breathGain = null;

    safeStop(this.harmonic?.osc);
    this.harmonic?.gain.disconnect();
    this.harmonic = null;

    safeStop(this.ambient?.lfo);
    this.ambient?.lfoGain?.disconnect();
    safeStop(this.ambient?.osc);
    this.ambient?.gain.disconnect();
    this.ambient = null;

    safeStop(this.noiseSource);     this.noiseSource = null;
    this.noiseGain?.disconnect();   this.noiseGain = null;

    this.outputFilter?.disconnect(); this.outputFilter = null;
    this.masterGain?.disconnect();   this.masterGain = null;
  }

  /** Graceful 0.6 s fade-out, then stop all nodes. */
  stopOscillator() {
    if (!this.audioCtx || !this.masterGain) {
      this._teardownSoundLayers();
      return;
    }
    const now = this.audioCtx.currentTime;
    this.masterGain.gain.linearRampToValueAtTime(0, now + 0.6);
    setTimeout(() => this._teardownSoundLayers(), 700);
    console.log('[RespiraLoop] Sound fading out (0.6 s)');
  }

  stopMicAndSound() {
    this.stopMic();
    this.stopOscillator();
  }
}
