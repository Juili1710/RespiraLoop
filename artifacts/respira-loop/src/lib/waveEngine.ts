/**
 * waveEngine.ts  (frontend/lib)
 * ──────────────────────────────
 * Defines breathing patterns for every mode and renders the reference waveform.
 *
 * WHERE TO EDIT
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  // EDIT BREATHING PATTERN HERE                                          │
 * │  1. Add/change mode entries in MODES{} below (cycle durations in seconds)│
 * │  2. Add a matching case in getReferenceY() with your wave math           │
 * │  3. Add the mode to the OpenAPI enum: lib/api-spec/openapi.yaml          │
 * │  4. Add sound config in:  src/lib/soundModes.ts (// EDIT SOUND HERE)     │
 * │  5. Add ambient layer in: src/lib/soundEngine.ts startOscillator()       │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * COORDINATE SYSTEM
 *   getReferenceY() returns y ∈ [0, 1]
 *     1 = lungs full (top of wave, above centerY)
 *     0 = lungs empty (bottom of wave, below centerY)
 *   BreathVisualizer maps this to canvas coordinates:
 *     canvasY = centerY - (y - 0.5) * 2 * halfAmplitude
 */

import { CreateSessionMode } from "@workspace/api-client-react";

// ── Mode configuration ───────────────────────────────────────────────────────
// EDIT BREATHING PATTERN HERE — change durations, base frequencies and labels

export interface ModeConfig {
  cycleDuration: number;   // total seconds for one full breath cycle
  inhaleDuration: number;  // seconds spent inhaling (used for lag calculation)
  baseHz: number;          // fallback base frequency if soundModes.ts has no entry
  label: string;
  description: string;
  emoji: string;
}

export const MODES: Record<CreateSessionMode, ModeConfig> = {
  // ── EDIT BREATHING PATTERN HERE ────────────────────────────────────────────

  focus: {
    cycleDuration:  8,  // 4s in + 4s out
    inhaleDuration: 4,
    baseHz: 400,
    label: 'Focus',
    description: '4s inhale / 4s exhale',
    emoji: '🧠',
  },

  sleep: {
    cycleDuration:  14, // 4s in + 2s hold + 8s out
    inhaleDuration: 4,
    baseHz: 200,
    label: 'Sleep',
    description: '4s inhale / 2s hold / 8s exhale',
    emoji: '🌙',
  },

  yoga: {
    cycleDuration:  16, // box: 4+4+4+4
    inhaleDuration: 4,
    baseHz: 330,
    label: 'Yoga',
    description: 'Box: 4s inhale / 4s hold / 4s exhale / 4s hold',
    emoji: '🧘',
  },

  panic: {
    cycleDuration:  11, // 2s in + 1s hold + 8s out
    inhaleDuration: 2,
    baseHz: 380,
    label: 'Panic Calm',
    description: '2s inhale / 1s hold / 8s exhale',
    emoji: '💙',
  },

  hrv: {
    cycleDuration:  10, // 5s in + 5s out (6 breaths/min resonance frequency)
    inhaleDuration: 5,
    baseHz: 280,
    label: 'HRV',
    description: '5s inhale / 5s exhale — 6 breaths/min',
    emoji: '❤️',
  },

  driverAlert: {
    cycleDuration:  3,  // 2s sharp in + 1s fast out
    inhaleDuration: 2,
    baseHz: 440,
    label: 'Driver Alert',
    description: '2s sharp inhale / 1s fast exhale',
    emoji: '🚗',
  },

  singing: {
    cycleDuration:  10, // 2s in + 8s long controlled out
    inhaleDuration: 2,
    baseHz: 350,
    label: 'Singing',
    description: '2s inhale / 8s long controlled exhale',
    emoji: '🎵',
  },

  swimming: {
    cycleDuration:  10, // 3s in + 2s hold + 5s out
    inhaleDuration: 3,
    baseHz: 310,
    label: 'Swimming',
    description: '3s inhale / 2s hold / 5s exhale',
    emoji: '🏊',
  },

  // ── END EDIT BREATHING PATTERN HERE ────────────────────────────────────────
};

// ── Wave rendering ───────────────────────────────────────────────────────────

export type PhaseType = 'inhale' | 'hold' | 'exhale';

/**
 * Returns the normalised Y value [0..1] for the reference wave at time t (seconds).
 * Also returns the current breath phase for colour coding.
 *
 * // EDIT BREATHING PATTERN HERE
 * Add a case for any new mode you add to MODES above.
 */
export function getReferenceY(t: number, mode: CreateSessionMode): { y: number; phase: PhaseType } {
  const cfg   = MODES[mode];
  const cycle = t % cfg.cycleDuration;

  switch (mode) {
    // ── EDIT BREATHING PATTERN HERE ──────────────────────────────────────────

    case 'focus': {
      // Smooth sine: 4 s rise → 4 s fall
      const y = 0.5 + 0.5 * Math.sin((2 * Math.PI * cycle) / cfg.cycleDuration);
      return { y, phase: cycle < cfg.cycleDuration / 2 ? 'inhale' : 'exhale' };
    }

    case 'sleep': {
      const IN = 4, HOLD = 2, OUT = 8;
      if (cycle < IN)               return { y: cycle / IN,                          phase: 'inhale' };
      if (cycle < IN + HOLD)        return { y: 1,                                   phase: 'hold'   };
      return { y: 1 - (cycle - IN - HOLD) / OUT,                                     phase: 'exhale' };
    }

    case 'yoga': {
      const P = 4;
      if (cycle < P)      return { y: cycle / P,                  phase: 'inhale' };
      if (cycle < P * 2)  return { y: 1,                          phase: 'hold'   };
      if (cycle < P * 3)  return { y: 1 - (cycle - P * 2) / P,   phase: 'exhale' };
      return { y: 0, phase: 'hold' };
    }

    case 'panic': {
      const IN = 2, HOLD = 1, OUT = 8;
      if (cycle < IN)               return { y: cycle / IN,                          phase: 'inhale' };
      if (cycle < IN + HOLD)        return { y: 1,                                   phase: 'hold'   };
      return { y: 1 - (cycle - IN - HOLD) / OUT,                                     phase: 'exhale' };
    }

    case 'hrv': {
      // Slow smooth sine — 5 s up, 5 s down
      const y = 0.5 + 0.5 * Math.sin((2 * Math.PI * cycle) / cfg.cycleDuration);
      return { y, phase: cycle < 5 ? 'inhale' : 'exhale' };
    }

    case 'driverAlert': {
      // Steep inhale (√ curve for urgency), fast exhale
      const IN = 2, OUT = 1;
      if (cycle < IN) return { y: Math.pow(cycle / IN, 0.5), phase: 'inhale' };
      return { y: 1 - (cycle - IN) / OUT,                    phase: 'exhale' };
    }

    case 'singing': {
      // Quick inhale, very long slow exhale
      const IN = 2, OUT = 8;
      if (cycle < IN) return { y: cycle / IN,           phase: 'inhale' };
      return { y: 1 - (cycle - IN) / OUT,               phase: 'exhale' };
    }

    case 'swimming': {
      // Long inhale, hold, controlled exhale
      const IN = 3, HOLD = 2, OUT = 5;
      if (cycle < IN)               return { y: cycle / IN,                          phase: 'inhale' };
      if (cycle < IN + HOLD)        return { y: 1,                                   phase: 'hold'   };
      return { y: 1 - (cycle - IN - HOLD) / OUT,                                     phase: 'exhale' };
    }

    // ── END EDIT BREATHING PATTERN HERE ──────────────────────────────────────
  }
}

/**
 * Returns the dot's x position as a fraction [0..1] for the given time.
 * Used by the visualizer to place the moving dot.
 */
export function getDotXFraction(t: number, mode: CreateSessionMode): number {
  const cfg = MODES[mode];
  return (t % cfg.cycleDuration) / cfg.cycleDuration;
}
