/**
 * soundModes.ts
 * ─────────────
 * Central sound design configuration for every breathing mode.
 *
 * ARCHITECTURE
 *   This file is the single source of truth for all audio parameters.
 *   soundEngine.ts reads from here and should NOT contain raw numbers.
 *
 * HOW TO EDIT
 *   ┌─────────────────────────────────────────────────────────────┐
 *   │  // EDIT SOUND HERE                                         │
 *   │  Change values in SOUND_MODES below to tune each mode.      │
 *   │  To add a new mode: add a new entry matching CreateSessionMode│
 *   └─────────────────────────────────────────────────────────────┘
 *
 * KEY PARAMETERS
 *   breathHz      Base frequency of the breath modulation oscillator (Hz)
 *   ambientHz     Frequency of the background ambient oscillator (Hz)
 *   ambientType   Web Audio oscillator type: 'sine'|'triangle'|'sawtooth'|'square'
 *   lfoRate       Speed of the volume LFO in Hz (0 = disabled)
 *   lfoDepth      Depth of LFO modulation (0–1, applied to gain)
 *   outputLpHz    Lowpass filter cutoff on the output chain (Hz)
 *   noiseEnabled  Whether to add filtered white noise to this mode
 *   noiseBandHz   Center frequency of the noise bandpass filter (Hz)
 *   noiseBandQ    Q factor of the noise bandpass filter
 */

// EDIT SOUND HERE — add, remove or tune any mode below

export interface SoundModeConfig {
  /** Base frequency for the breath-driven oscillator (Hz). */
  breathHz: number;
  /** Background ambient oscillator frequency (Hz). */
  ambientHz: number;
  /** Waveform type for the ambient oscillator. */
  ambientType: OscillatorType;
  /** LFO rate in Hz. 0 disables the LFO. */
  lfoRate: number;
  /** LFO gain depth (0–1). */
  lfoDepth: number;
  /** Master output lowpass filter cutoff (Hz). */
  outputLpHz: number;
  /** Whether to layer in bandpass-filtered white noise. */
  noiseEnabled: boolean;
  /** Bandpass filter center Hz for noise (if noiseEnabled). */
  noiseBandHz?: number;
  /** Bandpass filter Q for noise (if noiseEnabled). */
  noiseBandQ?: number;
  /** Human-readable description shown in logs. */
  description: string;
}

export const SOUND_MODES: Record<string, SoundModeConfig> = {
  // ── EDIT SOUND HERE ───────────────────────────────────────────────────────

  focus: {
    breathHz:    400,
    ambientHz:   100,
    ambientType: 'sine',
    lfoRate:     0.25,   // 1 pulse per 4 s
    lfoDepth:    0.06,
    outputLpHz:  800,
    noiseEnabled: false,
    description: 'Sub-bass pulse with slow LFO tremolo',
  },

  sleep: {
    breathHz:    200,
    ambientHz:   60,
    ambientType: 'triangle',
    lfoRate:     0,
    lfoDepth:    0,
    outputLpHz:  600,
    noiseEnabled: true,
    noiseBandHz:  400,
    noiseBandQ:   0.8,
    description: 'Ocean wind: filtered white noise',
  },

  yoga: {
    breathHz:    330,
    ambientHz:   165,    // octave below
    ambientType: 'sine',
    lfoRate:     0.1,
    lfoDepth:    0.03,
    outputLpHz:  750,
    noiseEnabled: false,
    description: 'Soft harmonic drone with very slow swell',
  },

  panic: {
    breathHz:    380,
    ambientHz:   190,
    ambientType: 'triangle',
    lfoRate:     0.08,
    lfoDepth:    0.04,
    outputLpHz:  800,
    noiseEnabled: false,
    description: 'Warm pad with very slow LFO swell',
  },

  hrv: {
    breathHz:    280,
    ambientHz:   140,
    ambientType: 'sine',
    lfoRate:     0.1,
    lfoDepth:    0.05,
    outputLpHz:  700,
    noiseEnabled: false,
    description: 'Deep resonant sine with slow LFO',
  },

  driverAlert: {
    breathHz:    440,
    ambientHz:   330,
    ambientType: 'sawtooth',
    lfoRate:     0.6,    // fast pulse for alertness
    lfoDepth:    0.04,
    outputLpHz:  900,
    noiseEnabled: false,
    description: 'Bright sawtooth with fast pulse LFO',
  },

  singing: {
    breathHz:    350,
    ambientHz:   175,
    ambientType: 'sine',
    lfoRate:     0.05,
    lfoDepth:    0.03,
    outputLpHz:  750,
    noiseEnabled: false,
    description: 'Warm harmonic drone with slow vibrato',
  },

  swimming: {
    breathHz:    310,
    ambientHz:   124,
    ambientType: 'triangle',
    lfoRate:     0.12,
    lfoDepth:    0.04,
    outputLpHz:  650,
    noiseEnabled: true,
    noiseBandHz:  350,
    noiseBandQ:   0.6,
    description: 'Ocean-like: filtered noise + low triangle drone',
  },

  // ── END EDIT SOUND HERE ───────────────────────────────────────────────────
};
