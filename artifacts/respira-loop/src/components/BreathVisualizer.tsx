import React, { useEffect, useRef, useState } from 'react';
import { CreateSessionMode } from "@workspace/api-client-react";
import { getPhaseInfo, PhaseType } from '../hooks/use-breath-engine';

interface BreathVisualizerProps {
  mode: CreateSessionMode;
  isActive: boolean;
  amplitude: number;
}

const PHASE_COLORS = {
  inhale: '#3B82F6', // Blue
  exhale: '#14B8A6', // Teal
  hold: '#8B5CF6',   // Purple
};

export function BreathVisualizer({ mode, isActive, amplitude }: BreathVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [currentPhase, setCurrentPhase] = useState<PhaseType>('inhale');
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let startTime = performance.now();
    
    // Maintain a history of user amplitudes for the trailing effect
    const userHistory: number[] = new Array(200).fill(0);

    const render = (time: number) => {
      // If inactive, just draw a flat calming line
      const t = isActive ? (time - startTime) / 1000 : 0;
      
      // Update history
      userHistory.shift();
      userHistory.push(isActive ? amplitude : 0);

      const width = canvas.width;
      const height = canvas.height;
      const centerY = height / 2;
      const waveHeight = height * 0.35;

      ctx.clearRect(0, 0, width, height);

      // We map the next 10 seconds across the canvas width
      const timeWindow = 10; 
      
      // Draw Reference Wave
      ctx.beginPath();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      for (let x = 0; x < width; x++) {
        const pointTime = t + (x / width) * timeWindow;
        const { y } = getPhaseInfo(pointTime, mode);
        // y is 0 to 1, map to canvas
        const canvasY = centerY + waveHeight - (y * waveHeight * 2);
        if (x === 0) ctx.moveTo(x, canvasY);
        else ctx.lineTo(x, canvasY);
      }
      ctx.stroke();

      // Current exact Phase info
      const { type: currentType, y: currentIdealY } = getPhaseInfo(t, mode);
      setCurrentPhase(currentType);

      // Draw User Wave History
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PHASE_COLORS[currentType];
      ctx.shadowBlur = 15;
      ctx.shadowColor = PHASE_COLORS[currentType];
      
      for (let i = 0; i < userHistory.length; i++) {
        const x = (i / userHistory.length) * (width * 0.2); // Draw user history in the first 20% of canvas
        const uAmp = userHistory[i];
        // User amplitude mapped to Y
        const canvasY = centerY + waveHeight - (uAmp * waveHeight * 2);
        if (i === 0) ctx.moveTo(x, canvasY);
        else ctx.lineTo(x, canvasY);
      }
      ctx.stroke();
      ctx.shadowBlur = 0; // reset

      // Draw moving indicator (Target dot)
      const targetCanvasY = centerY + waveHeight - (currentIdealY * waveHeight * 2);
      const targetX = width * 0.2; // Fixed at 20% of width
      
      ctx.beginPath();
      ctx.arc(targetX, targetCanvasY, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.shadowBlur = 20;
      ctx.shadowColor = 'white';
      ctx.fill();
      ctx.shadowBlur = 0;
      
      // Draw User current dot
      const currentUserCanvasY = centerY + waveHeight - (amplitude * waveHeight * 2);
      ctx.beginPath();
      ctx.arc(targetX, currentUserCanvasY, 8, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? PHASE_COLORS[currentType] : 'gray';
      ctx.fill();

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [mode, isActive, amplitude]);

  return (
    <div className="relative w-full rounded-3xl overflow-hidden glass-panel flex flex-col items-center justify-center p-6">
      <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center z-10">
        <h2 
          className="text-3xl font-bold uppercase tracking-widest transition-colors duration-500"
          style={{ color: isActive ? PHASE_COLORS[currentPhase] : 'rgba(255,255,255,0.5)' }}
        >
          {isActive ? currentPhase : 'READY'}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isActive ? 'Follow the moving dot with your breath' : 'Press start when you are ready'}
        </p>
      </div>
      
      <canvas 
        ref={canvasRef} 
        width={800} 
        height={400} 
        className="w-full h-[300px] md:h-[400px] object-cover"
      />
    </div>
  );
}
