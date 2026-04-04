import { BreathState } from './breathDetection';

export interface SessionFeatures {
  inhaleDuration: number;    // avg seconds per inhale
  exhaleDuration: number;    // avg seconds per exhale
  holdDuration: number;      // avg seconds per hold
  breathingRate: number;     // breaths per minute
  amplitudeVariance: number; // variance of amplitude readings
  lagFromReference: number;  // avg seconds user lags behind reference peak
  stabilityScore: number;    // [0..1], 1 = very stable
}

export interface StoredFeatures extends SessionFeatures {
  mode: string;
  timestamp: string;
  soundRatings?: SoundRatings;
}

export interface SoundRatings {
  pleasantness: number;
  calmness: number;
  annoyance: number;
  clarity: number;
  immersion: number;
}

interface StateEntry {
  state: BreathState;
  t: number; // seconds (performance.now() / 1000)
}

export class FeatureExtractor {
  private stateHistory: StateEntry[] = [];
  private amplitudeBuffer: number[] = [];
  private cycleCount   = 0;
  private startTime    = 0;
  private lagSamples:   number[] = [];
  private lastRefPeakTime = 0;

  reset() {
    this.stateHistory     = [];
    this.amplitudeBuffer  = [];
    this.cycleCount       = 0;
    this.startTime        = performance.now() / 1000;
    this.lagSamples       = [];
    this.lastRefPeakTime  = 0;
  }

  /**
   * Call every animation frame.
   * @param state        current breath state
   * @param amplitude    current smoothed amplitude [0..1]
   * @param refPeakTime  time of the most recent reference wave peak (seconds since session start)
   */
  update(state: BreathState, amplitude: number, refPeakTime: number) {
    const now = performance.now() / 1000;

    this.amplitudeBuffer.push(amplitude);
    if (this.amplitudeBuffer.length > 600) this.amplitudeBuffer.shift();

    const last = this.stateHistory[this.stateHistory.length - 1];
    if (!last || last.state !== state) {
      this.stateHistory.push({ state, t: now });

      // Count complete breath cycles (exhale→inhale transition)
      if (last?.state === 'exhale' && state === 'inhale') {
        this.cycleCount++;
      }

      // Detect user peak: inhale→(hold|exhale) transition
      if (last?.state === 'inhale' && (state === 'hold' || state === 'exhale')) {
        if (refPeakTime > 0 && refPeakTime !== this.lastRefPeakTime) {
          const userPeakOffset = now - this.startTime;
          this.lagSamples.push(userPeakOffset - refPeakTime);
          this.lastRefPeakTime = refPeakTime;
        }
      }
    }
  }

  /** Get current features snapshot. Safe to call at any time. */
  getFeatures(): SessionFeatures {
    const elapsed = Math.max(1, (performance.now() / 1000) - this.startTime);

    // Per-state durations
    let inhaleDur = 0, exhaleDur = 0, holdDur = 0;
    let inCount = 0, exCount = 0, holdCount = 0;

    for (let i = 1; i < this.stateHistory.length; i++) {
      const dur = this.stateHistory[i].t - this.stateHistory[i - 1].t;
      switch (this.stateHistory[i - 1].state) {
        case 'inhale': inhaleDur += dur; inCount++; break;
        case 'exhale': exhaleDur += dur; exCount++; break;
        case 'hold':   holdDur   += dur; holdCount++; break;
      }
    }

    // Breathing rate (full cycles per minute)
    const breathingRate = Math.min(60, Math.max(0, (this.cycleCount / elapsed) * 60));

    // Amplitude variance
    const buf = this.amplitudeBuffer;
    const mean = buf.length ? buf.reduce((a, b) => a + b, 0) / buf.length : 0;
    const variance = buf.length
      ? buf.reduce((a, b) => a + (b - mean) ** 2, 0) / buf.length
      : 0;

    // Average lag (absolute)
    const avgLag = this.lagSamples.length
      ? this.lagSamples.reduce((a, b) => a + Math.abs(b), 0) / this.lagSamples.length
      : 0;

    // Stability: low variance → high stability
    const stabilityScore = Math.max(0, Math.min(1, 1 - variance * 25));

    return {
      inhaleDuration:   inCount   ? inhaleDur / inCount   : 0,
      exhaleDuration:   exCount   ? exhaleDur / exCount   : 0,
      holdDuration:     holdCount ? holdDur   / holdCount : 0,
      breathingRate,
      amplitudeVariance: variance,
      lagFromReference:  avgLag,
      stabilityScore,
    };
  }

  /** Returns the current reference peak time offset for the given mode cycle duration and session t. */
  static getRefPeakTime(sessionElapsedSeconds: number, inhaleDuration: number, cycleDuration: number): number {
    const cyclePos = sessionElapsedSeconds % cycleDuration;
    // Peak is at the end of the inhale phase
    const lastCycleStart = sessionElapsedSeconds - cyclePos;
    return lastCycleStart + inhaleDuration;
  }
}
