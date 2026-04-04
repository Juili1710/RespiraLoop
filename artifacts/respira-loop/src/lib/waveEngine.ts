import { CreateSessionMode } from "@workspace/api-client-react";

export interface ModeConfig {
  cycleDuration: number;
  inhaleDuration: number; // seconds of the inhale phase (for lag calc)
  baseHz: number;
  label: string;
  description: string;
  emoji: string;
}

export const MODES: Record<CreateSessionMode, ModeConfig> = {
  focus: {
    cycleDuration: 8,
    inhaleDuration: 4,
    baseHz: 400,
    label: "Focus",
    description: "4s inhale / 4s exhale",
    emoji: "🧠",
  },
  sleep: {
    cycleDuration: 14,
    inhaleDuration: 4,
    baseHz: 200,
    label: "Sleep",
    description: "4s inhale / 2s hold / 8s exhale",
    emoji: "🌙",
  },
  yoga: {
    cycleDuration: 16,
    inhaleDuration: 4,
    baseHz: 330,
    label: "Yoga",
    description: "Box: 4s inhale / 4s hold / 4s exhale / 4s hold",
    emoji: "🧘",
  },
  panic: {
    cycleDuration: 11,
    inhaleDuration: 2,
    baseHz: 380,
    label: "Panic Calm",
    description: "2s inhale / 1s hold / 8s exhale",
    emoji: "💙",
  },
  hrv: {
    cycleDuration: 10,
    inhaleDuration: 5,
    baseHz: 280,
    label: "HRV",
    description: "5s inhale / 5s exhale — 6 breaths/min",
    emoji: "❤️",
  },
  driverAlert: {
    cycleDuration: 3,
    inhaleDuration: 2,
    baseHz: 440,
    label: "Driver Alert",
    description: "2s sharp inhale / 1s fast exhale",
    emoji: "🚗",
  },
  singing: {
    cycleDuration: 10,
    inhaleDuration: 2,
    baseHz: 350,
    label: "Singing",
    description: "2s inhale / 8s long controlled exhale",
    emoji: "🎵",
  },
  swimming: {
    cycleDuration: 10,
    inhaleDuration: 3,
    baseHz: 310,
    label: "Swimming",
    description: "3s inhale / 2s hold / 5s exhale",
    emoji: "🏊",
  },
};

export type PhaseType = 'inhale' | 'hold' | 'exhale';

/**
 * Returns normalized y [0..1] for reference wave at time t (seconds).
 * 0 = bottom (exhale done), 1 = top (full inhale).
 */
export function getReferenceY(t: number, mode: CreateSessionMode): { y: number; phase: PhaseType } {
  const cfg = MODES[mode];
  const cycle = t % cfg.cycleDuration;

  switch (mode) {
    case 'focus': {
      const y = 0.5 + 0.5 * Math.sin((2 * Math.PI * cycle) / cfg.cycleDuration);
      return { y, phase: cycle < cfg.cycleDuration / 2 ? 'inhale' : 'exhale' };
    }

    case 'sleep': {
      const IN = 4, HOLD = 2, OUT = 8;
      if (cycle < IN)               return { y: cycle / IN, phase: 'inhale' };
      if (cycle < IN + HOLD)        return { y: 1, phase: 'hold' };
      return { y: 1 - (cycle - IN - HOLD) / OUT, phase: 'exhale' };
    }

    case 'yoga': {
      const P = 4;
      if (cycle < P)     return { y: cycle / P, phase: 'inhale' };
      if (cycle < P * 2) return { y: 1, phase: 'hold' };
      if (cycle < P * 3) return { y: 1 - (cycle - P * 2) / P, phase: 'exhale' };
      return { y: 0, phase: 'hold' };
    }

    case 'panic': {
      const IN = 2, HOLD = 1, OUT = 8;
      if (cycle < IN)               return { y: cycle / IN, phase: 'inhale' };
      if (cycle < IN + HOLD)        return { y: 1, phase: 'hold' };
      return { y: 1 - (cycle - IN - HOLD) / OUT, phase: 'exhale' };
    }

    case 'hrv': {
      // Smooth sine — 5s up / 5s down
      const y = 0.5 + 0.5 * Math.sin((2 * Math.PI * cycle) / cfg.cycleDuration);
      return { y, phase: cycle < 5 ? 'inhale' : 'exhale' };
    }

    case 'driverAlert': {
      // 2s sharp inhale (steep sine quarter-wave), 1s fast exhale
      const IN = 2, OUT = 1;
      if (cycle < IN) {
        // steep curve for urgency
        const y = Math.pow(cycle / IN, 0.5);
        return { y, phase: 'inhale' };
      }
      return { y: 1 - (cycle - IN) / OUT, phase: 'exhale' };
    }

    case 'singing': {
      // 2s inhale, 8s long slow exhale
      const IN = 2, OUT = 8;
      if (cycle < IN) return { y: cycle / IN, phase: 'inhale' };
      return { y: 1 - (cycle - IN) / OUT, phase: 'exhale' };
    }

    case 'swimming': {
      // 3s inhale / 2s hold / 5s exhale
      const IN = 3, HOLD = 2, OUT = 5;
      if (cycle < IN)               return { y: cycle / IN, phase: 'inhale' };
      if (cycle < IN + HOLD)        return { y: 1, phase: 'hold' };
      return { y: 1 - (cycle - IN - HOLD) / OUT, phase: 'exhale' };
    }
  }
}

export function getDotXFraction(t: number, mode: CreateSessionMode): number {
  const cfg = MODES[mode];
  return (t % cfg.cycleDuration) / cfg.cycleDuration;
}
