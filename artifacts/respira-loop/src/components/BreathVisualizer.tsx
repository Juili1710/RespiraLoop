import React, { useEffect, useRef, useState } from 'react';
import { CreateSessionMode } from "@workspace/api-client-react";
import { getReferenceY, getDotXFraction, MODES, PhaseType } from '../lib/waveEngine';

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

const USER_HISTORY_LEN = 300;

export function BreathVisualizer({ mode, isActive, amplitude, breathState }: BreathVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const userHistoryRef = useRef<number[]>(new Array(USER_HISTORY_LEN).fill(0));
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    startTimeRef.current = performance.now();

    const render = (now: number) => {
      const t = isActive ? (now - startTimeRef.current) / 1000 : 0;

      // Push amplitude into user history
      userHistoryRef.current.shift();
      userHistoryRef.current.push(isActive ? amplitude : 0);

      const W = canvas.width;
      const H = canvas.height;

      // Divide into top half (reference) and bottom half (user)
      const halfH = H / 2;
      const PADDING = 16;
      const waveH = halfH - PADDING * 2;

      ctx.clearRect(0, 0, W, H);

      // ── Divider ──────────────────────────────────────────────────────
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.moveTo(0, halfH);
      ctx.lineTo(W, halfH);
      ctx.stroke();

      // ── Labels ───────────────────────────────────────────────────────
      ctx.font = '11px Inter, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillText('REFERENCE', 10, PADDING - 2);
      ctx.fillText('YOUR BREATH', 10, halfH + PADDING - 2);

      // ── REFERENCE WAVE (top half) ─────────────────────────────────────
      const cycleDur = MODES[mode].cycleDuration;
      const dotXFrac = getDotXFraction(t, mode);
      const dotX = dotXFrac * W;

      // Draw reference waveform spanning one full cycle across canvas width
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      for (let x = 0; x <= W; x++) {
        const timeAtX = (x / W) * cycleDur;
        const { y } = getReferenceY(timeAtX, mode);
        const canvasY = halfH - PADDING - y * waveH;
        if (x === 0) ctx.moveTo(x, canvasY);
        else ctx.lineTo(x, canvasY);
      }
      ctx.stroke();

      // Glow the segment behind the moving dot
      const dotPhaseTime = dotXFrac * cycleDur;
      const { y: dotY, phase } = getReferenceY(dotPhaseTime, mode);
      const glowColor = PHASE_COLORS[phase];

      ctx.beginPath();
      ctx.lineWidth = 4;
      ctx.strokeStyle = glowColor + 'AA';
      ctx.shadowBlur = 12;
      ctx.shadowColor = glowColor;
      for (let x = 0; x <= dotX; x++) {
        const timeAtX = (x / W) * cycleDur;
        const { y } = getReferenceY(timeAtX, mode);
        const canvasY = halfH - PADDING - y * waveH;
        if (x === 0) ctx.moveTo(x, canvasY);
        else ctx.lineTo(x, canvasY);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Moving dot on reference wave
      const dotCanvasY = halfH - PADDING - dotY * waveH;
      ctx.beginPath();
      ctx.arc(dotX, dotCanvasY, 10, 0, Math.PI * 2);
      ctx.fillStyle = 'white';
      ctx.shadowBlur = 24;
      ctx.shadowColor = 'white';
      ctx.fill();
      ctx.shadowBlur = 0;

      // ── USER BREATH WAVE (bottom half) ───────────────────────────────
      const userColor = isActive ? PHASE_COLORS[breathState] : 'rgba(255,255,255,0.2)';
      const userBaseY = halfH + PADDING;

      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = userColor;
      ctx.shadowBlur = isActive ? 14 : 0;
      ctx.shadowColor = userColor;

      const hist = userHistoryRef.current;
      for (let i = 0; i < hist.length; i++) {
        const x = (i / hist.length) * W;
        const amp = hist[i];
        const canvasY = userBaseY + waveH - amp * waveH;
        if (i === 0) ctx.moveTo(x, canvasY);
        else ctx.lineTo(x, canvasY);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Current user amplitude dot
      const latestAmp = hist[hist.length - 1];
      const userDotX = W - 2;
      const userDotY = userBaseY + waveH - latestAmp * waveH;
      ctx.beginPath();
      ctx.arc(userDotX, userDotY, 7, 0, Math.PI * 2);
      ctx.fillStyle = userColor;
      ctx.shadowBlur = isActive ? 16 : 0;
      ctx.shadowColor = userColor;
      ctx.fill();
      ctx.shadowBlur = 0;

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, [mode, isActive, amplitude, breathState]);

  const phaseColor = PHASE_COLORS[breathState] ?? PHASE_COLORS.hold;

  return (
    <div className="relative w-full rounded-3xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
      {/* Phase label */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 text-center z-10">
        <h2
          className="text-2xl font-bold uppercase tracking-widest transition-colors duration-500"
          style={{ color: isActive ? phaseColor : 'rgba(255,255,255,0.4)' }}
        >
          {isActive ? breathState : 'READY'}
        </h2>
        <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.35)' }}>
          {isActive ? 'Follow the moving dot with your breath' : 'Press start when you are ready'}
        </p>
      </div>

      <canvas
        ref={canvasRef}
        width={900}
        height={440}
        className="w-full"
        style={{ height: '340px' }}
      />
    </div>
  );
}
