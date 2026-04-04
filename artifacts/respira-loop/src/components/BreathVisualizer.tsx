import React, { useEffect, useRef } from 'react';
import { CreateSessionMode } from "@workspace/api-client-react";
import { getReferenceY, MODES, PhaseType } from '../lib/waveEngine';

interface BreathVisualizerProps {
  mode: CreateSessionMode;
  isActive: boolean;
  amplitude: number;
  breathState: PhaseType | 'hold';
}

const PHASE_COLORS: Record<string, string> = {
  inhale: '#3B82F6',
  exhale: '#14B8A6',
  hold:   '#8B5CF6',
};

const HISTORY_LEN = 300; // samples kept in rolling buffer

/**
 * Compute mean and max of an array, guarded against empty/all-zero.
 */
function rollingStats(buf: number[]): { mean: number; max: number } {
  if (!buf.length) return { mean: 0, max: 0 };
  let sum = 0;
  let max = 0;
  for (const v of buf) {
    sum += v;
    if (v > max) max = v;
  }
  return { mean: sum / buf.length, max };
}

export function BreathVisualizer({ mode, isActive, amplitude, breathState }: BreathVisualizerProps) {
  const refCanvasRef  = useRef<HTMLCanvasElement>(null);
  const userCanvasRef = useRef<HTMLCanvasElement>(null);

  // Rolling amplitude history (raw, before normalization)
  const userHistoryRef = useRef<number[]>(new Array(HISTORY_LEN).fill(0));
  const startTimeRef   = useRef<number>(0);
  const rafRef         = useRef<number>(0);

  const amplitudeRef   = useRef(amplitude);
  const breathStateRef = useRef(breathState);
  const isActiveRef    = useRef(isActive);
  const modeRef        = useRef(mode);

  amplitudeRef.current   = amplitude;
  breathStateRef.current = breathState;
  isActiveRef.current    = isActive;
  modeRef.current        = mode;

  useEffect(() => {
    const refCanvas  = refCanvasRef.current;
    const userCanvas = userCanvasRef.current;
    if (!refCanvas || !userCanvas) return;

    const refCtx  = refCanvas.getContext('2d')!;
    const userCtx = userCanvas.getContext('2d')!;

    startTimeRef.current = performance.now();

    // Log waveform alignment so developers can confirm both canvases share the same centerY
    const refH  = refCanvas.height;
    const userH = userCanvas.height;
    console.log(
      `[RespiraLoop] Waveform aligned — refCanvas centerY: ${refH / 2}px, userCanvas centerY: ${userH / 2}px (both at H/2)`,
    );

    const render = (now: number) => {
      const amp     = amplitudeRef.current;
      const state   = breathStateRef.current;
      const active  = isActiveRef.current;
      const curMode = modeRef.current;
      const t       = active ? (now - startTimeRef.current) / 1000 : 0;

      // Push new amplitude sample into rolling history
      userHistoryRef.current.shift();
      userHistoryRef.current.push(active ? amp : 0);

      // ── Shared layout constants ─────────────────────────────────────
      const cycleDur  = MODES[curMode].cycleDuration;
      const userColor = active ? PHASE_COLORS[state] : 'rgba(255,255,255,0.15)';

      // ── REFERENCE CANVAS ────────────────────────────────────────────
      //    Ghost wave centered at centerY — NO dot here
      {
        const W  = refCanvas.width;
        const H  = refCanvas.height;
        const centerY  = H / 2;
        const halfAmp  = centerY * 0.72; // wave swings ±72% of half-height

        refCtx.clearRect(0, 0, W, H);

        // Label
        refCtx.font      = '11px Inter, sans-serif';
        refCtx.fillStyle = 'rgba(255,255,255,0.28)';
        refCtx.fillText('REFERENCE', 10, 14);

        // Center baseline
        refCtx.beginPath();
        refCtx.strokeStyle = 'rgba(255,255,255,0.06)';
        refCtx.lineWidth   = 1;
        refCtx.moveTo(0, centerY);
        refCtx.lineTo(W, centerY);
        refCtx.stroke();

        // Ghost reference wave — dull, full cycle visible
        refCtx.save();
        refCtx.beginPath();
        refCtx.lineWidth   = 2;
        refCtx.strokeStyle = 'rgba(255,255,255,0.18)';
        for (let x = 0; x <= W; x++) {
          const { y } = getReferenceY((x / W) * cycleDur, curMode);
          // y ∈ [0,1]; 0.5 = center → map to centerY
          const cy = centerY - (y - 0.5) * 2 * halfAmp;
          x === 0 ? refCtx.moveTo(x, cy) : refCtx.lineTo(x, cy);
        }
        refCtx.stroke();
        refCtx.restore();

        // Current-phase coloured highlight segment (from cycle start to current x)
        if (active) {
          const progressX = ((t % cycleDur) / cycleDur) * W;
          refCtx.save();
          refCtx.shadowBlur  = 10;
          refCtx.shadowColor = PHASE_COLORS[state] + '88';
          refCtx.beginPath();
          refCtx.lineWidth   = 3;
          refCtx.strokeStyle = PHASE_COLORS[state] + '55';
          for (let x = 0; x <= Math.ceil(progressX); x++) {
            const { y } = getReferenceY((x / W) * cycleDur, curMode);
            const cy = centerY - (y - 0.5) * 2 * halfAmp;
            x === 0 ? refCtx.moveTo(x, cy) : refCtx.lineTo(x, cy);
          }
          refCtx.stroke();
          refCtx.restore();
        }
      }

      // ── USER BREATH CANVAS ───────────────────────────────────────────
      //    Normalized amplitude, same centerY, dot at leading edge
      {
        const W = userCanvas.width;
        const H = userCanvas.height;
        const centerY = H / 2;
        const halfAmp = centerY * 0.72;

        userCtx.clearRect(0, 0, W, H);

        // Label
        userCtx.font      = '11px Inter, sans-serif';
        userCtx.fillStyle = 'rgba(255,255,255,0.28)';
        userCtx.fillText('YOUR BREATH', 10, 14);

        // Center baseline
        userCtx.beginPath();
        userCtx.strokeStyle = 'rgba(255,255,255,0.06)';
        userCtx.lineWidth   = 1;
        userCtx.moveTo(0, centerY);
        userCtx.lineTo(W, centerY);
        userCtx.stroke();

        // Compute normalization stats from rolling history
        const hist = userHistoryRef.current;
        const { mean, max } = rollingStats(hist);
        const hasSignal = max > 0.008; // meaningful breath signal present

        // Build normalized sample array: (value - mean) / max
        // Each sample ∈ roughly [-1, 1]; clamp to [-1, 1]
        const normalised: number[] = hist.map(v => {
          if (!hasSignal) return 0;
          const n = (v - mean) / max;
          return Math.max(-1, Math.min(1, n));
        });

        // 3-point moving-average smoothing then draw
        userCtx.save();
        userCtx.shadowBlur  = active ? 14 : 0;
        userCtx.shadowColor = userColor;
        userCtx.beginPath();
        userCtx.lineWidth   = 3;
        userCtx.strokeStyle = userColor;

        for (let i = 0; i < normalised.length; i++) {
          const x = (i / (normalised.length - 1)) * W;
          const s = (
            (normalised[Math.max(0, i - 1)] +
             normalised[i] +
             normalised[Math.min(normalised.length - 1, i + 1)]) / 3
          );
          // s ∈ [-1,1]; positive = inhale (above centerY), negative = exhale (below)
          const cy = centerY - s * halfAmp;
          i === 0 ? userCtx.moveTo(x, cy) : userCtx.lineTo(x, cy);
        }
        userCtx.stroke();
        userCtx.restore();

        // Moving dot — follows user waveform at the leading edge (right side)
        if (active) {
          const latestNorm  = normalised[normalised.length - 1];
          const dotY        = centerY - latestNorm * halfAmp;
          const dotX        = W - 4;

          // Outer glow ring
          userCtx.save();
          userCtx.shadowBlur  = 28;
          userCtx.shadowColor = 'white';
          userCtx.beginPath();
          userCtx.arc(dotX, dotY, 11, 0, Math.PI * 2);
          userCtx.fillStyle = 'rgba(255,255,255,0.9)';
          userCtx.fill();
          userCtx.restore();

          // Inner colored dot
          userCtx.save();
          userCtx.beginPath();
          userCtx.arc(dotX, dotY, 5, 0, Math.PI * 2);
          userCtx.fillStyle = userColor;
          userCtx.fill();
          userCtx.restore();
        }
      }

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, []); // single persistent loop, all state via refs

  const phaseColor = PHASE_COLORS[breathState] ?? PHASE_COLORS.hold;

  return (
    <div
      className="w-full rounded-3xl overflow-hidden flex flex-col"
      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
    >
      {/* Phase label */}
      <div className="text-center pt-4 pb-1">
        <h2
          className="text-2xl font-bold uppercase tracking-widest transition-colors duration-500"
          style={{ color: isActive ? phaseColor : 'rgba(255,255,255,0.38)' }}
        >
          {isActive ? breathState : 'READY'}
        </h2>
        <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>
          {isActive
            ? 'Match your breath to the reference shape above'
            : 'Press start when you are ready'}
        </p>
      </div>

      {/* Reference canvas — ghost wave, no dot */}
      <canvas
        ref={refCanvasRef}
        width={900}
        height={200}
        className="w-full"
        style={{ height: '150px' }}
      />

      {/* Shared-baseline divider */}
      <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)', margin: '0 20px' }} />

      {/* User breath canvas — normalized, moving dot at leading edge */}
      <canvas
        ref={userCanvasRef}
        width={900}
        height={200}
        className="w-full"
        style={{ height: '150px' }}
      />
    </div>
  );
}
