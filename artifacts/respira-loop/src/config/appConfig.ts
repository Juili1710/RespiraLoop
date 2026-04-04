/**
 * appConfig.ts  (frontend/config)
 * ────────────────────────────────
 * Central configuration file for the RespiraLoop frontend.
 *
 * ARCHITECTURE
 *   All magic numbers and feature flags live here so they are
 *   easy to find and change without hunting through components.
 *
 * WHERE TO EDIT
 *   • Breath detection thresholds  → APP_CONFIG.breath
 *   • Waveform rendering           → APP_CONFIG.waveform
 *   • Feature extraction rates     → APP_CONFIG.features
 *   • ML classifier thresholds     → APP_CONFIG.ml      (// EDIT ML MODEL HERE)
 *   • LocalStorage keys            → APP_CONFIG.storage
 */

export const APP_CONFIG = {

  // ── Breath Detection ─────────────────────────────────────────────────────
  // EDIT BREATHING PATTERN HERE
  breath: {
    /** Amplitude above which a rising signal is classified as 'inhale'. */
    inhaleThreshold: 0.05,
    /** Amplitude below which the signal is classified as 'hold' / silence. */
    holdThreshold: 0.02,
    /** EMA smoothing weight for the previous sample (0.85 * prev + 0.15 * new). */
    smoothingPrev: 0.85,
    smoothingCurrent: 0.15,
    /** Number of consecutive matching samples required before switching state (hysteresis). */
    hysteresisSamples: 3,
  },

  // ── Waveform Visualization ───────────────────────────────────────────────
  waveform: {
    /** Number of samples kept in the rolling amplitude history buffer. */
    historyLength: 300,
    /** Points used in the moving-average smoothing pass (must be odd). */
    smoothingWindow: 3,
    /** Fraction of canvas half-height that the wave swing occupies. */
    halfAmplitudeFraction: 0.72,
    /** Canvas logical width (layout unit, not CSS pixels). */
    canvasWidth: 900,
    /** Canvas logical height. */
    canvasHeight: 200,
  },

  // ── Feature Extraction ───────────────────────────────────────────────────
  features: {
    /** Update live feature readings every N animation frames (≈30fps → ~0.5 s). */
    updateIntervalFrames: 30,
    /** Minimum max-amplitude before normalization kicks in (prevents NaN on silence). */
    noiseFloor: 0.008,
  },

  // ── ML Classifier ────────────────────────────────────────────────────────
  // EDIT ML MODEL HERE
  ml: {
    /** Amplitude variance above this → classify as 'stress'. */
    stressVarianceThreshold: 0.04,
    /** Stability score below this → classify as 'stress'. */
    stressStabilityThreshold: 0.35,
    /** Breathing rate (bpm) above this → classify as 'alert'. */
    alertBreathRateThreshold: 18,
    /** Breathing rate (bpm) below this → classify as 'fatigue'. */
    fatigueBreathRateMax: 7,
    /** Rate AND variance threshold for secondary fatigue detection. */
    fatigueRateSecondary: 10,
    fatigueVarianceSecondary: 0.004,
  },

  // ── Dataset & Storage ────────────────────────────────────────────────────
  storage: {
    datasetKey:    'respiraloop_dataset',
    digitalTwinKey:'respiraloop_digital_twin',
    soundLogKey:   'respiraloop_sound_log',
    confusionKey:  'respiraloop_confusion',
    userIdKey:     'respiraloop_user_id',
  },

  // ── Microphone / Audio ────────────────────────────────────────────────────
  audio: {
    /** Bandpass filter for mic input — center frequency (Hz). */
    micBandpassHz: 600,
    /** Bandpass Q factor for mic filter. */
    micBandpassQ: 1,
    /** AnalyserNode FFT size. */
    fftSize: 512,
    /** AnalyserNode smoothing constant (0 = raw, 1 = fully smoothed). */
    analyserSmoothing: 0.4,
    /** Divisor for raw FFT → [0,1] normalization. */
    amplitudeNormDivisor: 80,
    /** Fade-out duration when session ends (seconds). */
    fadeOutSeconds: 0.6,
  },

} as const;
