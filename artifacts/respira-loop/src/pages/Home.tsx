import React, { useState, useEffect, useRef } from 'react';
import { CreateSessionMode, useCreateSession } from "@workspace/api-client-react";
import { useUserId } from '../hooks/use-user-id';
import { MODES, useAudioAnalyzer } from '../hooks/use-breath-engine';
import { BreathVisualizer } from '../components/BreathVisualizer';
import { StatsPanel } from '../components/StatsPanel';
import { FeedbackModal } from '../components/FeedbackModal';
import { Volume2, VolumeX, Play, Square, Wind } from 'lucide-react';
import { formatTime } from '../lib/utils';
import { useToast } from '../hooks/use-toast';

export default function Home() {
  const userId = useUserId();
  const { startMic, stopMic, getAmplitude, updateSonification } = useAudioAnalyzer();
  const { mutate: createSession, isPending: isCreatingSession } = useCreateSession();
  const { toast } = useToast();

  const [mode, setMode] = useState<CreateSessionMode>('focus');
  const [isActive, setIsActive] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [amplitude, setAmplitude] = useState(0);
  
  const [sessionTimer, setSessionTimer] = useState(0);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  
  const [showFeedback, setShowFeedback] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);

  // Animation Loop for updating amplitude state
  useEffect(() => {
    let afId: number;
    const loop = () => {
      if (isActive) {
        const amp = getAmplitude();
        setAmplitude(amp);
        updateSonification(amp, soundEnabled, mode);
      }
      afId = requestAnimationFrame(loop);
    };
    if (isActive) {
      afId = requestAnimationFrame(loop);
    } else {
      setAmplitude(0);
    }
    return () => cancelAnimationFrame(afId);
  }, [isActive, getAmplitude, updateSonification, soundEnabled, mode]);

  // Session Timer Loop
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive) {
      interval = setInterval(() => {
        setSessionTimer(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isActive]);

  const handleStartSession = async () => {
    const micStarted = await startMic();
    if (!micStarted) {
      toast({
        title: "Microphone required",
        description: "Please allow microphone access to analyze your breath.",
        variant: "destructive"
      });
      return;
    }
    setStartedAt(new Date().toISOString());
    setSessionTimer(0);
    setIsActive(true);
  };

  const handleEndSession = () => {
    setIsActive(false);
    stopMic();
    
    if (startedAt && sessionTimer > 5) {
      const endedAt = new Date().toISOString();
      
      createSession({
        data: {
          userId,
          mode,
          startedAt,
          endedAt,
          durationSeconds: sessionTimer
        }
      }, {
        onSuccess: (session) => {
          setCurrentSessionId(session.id);
          setShowFeedback(true);
        },
        onError: () => {
          toast({
            title: "Could not save session",
            description: "Your session wasn't saved, but great job practicing!",
            variant: "destructive"
          });
        }
      });
    } else {
      toast({
        title: "Session too short",
        description: "Session wasn't saved because it was less than 5 seconds.",
      });
    }
    
    setStartedAt(null);
  };

  const bgImage = `${import.meta.env.BASE_URL}images/hero-bg.png`;

  return (
    <div 
      className="min-h-screen relative w-full flex flex-col"
      style={{
        backgroundImage: `url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      }}
    >
      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-background/80 mix-blend-multiply z-0 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-transparent to-background z-0 pointer-events-none" />

      {/* Main Content */}
      <div className="relative z-10 flex flex-col flex-1 max-w-6xl mx-auto w-full px-4 py-8 md:py-12">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row items-center justify-between gap-6 mb-12">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center shadow-lg shadow-primary/20">
              <Wind className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-bold glow-text-primary">RespiraLoop</h1>
              <p className="text-sm text-muted-foreground tracking-wide uppercase">Breath-Driven Biofeedback</p>
            </div>
          </div>

          {/* Mode Selector */}
          <div className="glass-panel p-1.5 rounded-2xl flex items-center gap-1 overflow-x-auto max-w-full">
            {(Object.entries(MODES) as [CreateSessionMode, typeof MODES[CreateSessionMode]][]).map(([m, cfg]) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                disabled={isActive}
                className={`
                  px-4 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap
                  ${mode === m 
                    ? 'bg-white text-background shadow-md' 
                    : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}
                  ${isActive ? 'opacity-50 cursor-not-allowed' : ''}
                `}
              >
                {cfg.label}
              </button>
            ))}
          </div>
        </header>

        {/* Central Visualizer Area */}
        <main className="flex-1 flex flex-col items-center justify-center gap-12 w-full">
          
          <div className="w-full relative">
            <BreathVisualizer 
              mode={mode} 
              isActive={isActive} 
              amplitude={amplitude} 
            />
          </div>

          {/* Controls */}
          <div className="flex flex-col items-center gap-6">
            <div className="flex items-center gap-6">
              
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`p-4 rounded-full transition-all border border-white/10 ${
                  soundEnabled ? 'bg-white/10 text-primary' : 'bg-transparent text-muted-foreground'
                } hover:bg-white/20 hover:scale-105 active:scale-95`}
                title={soundEnabled ? "Disable Sound" : "Enable Sound"}
              >
                {soundEnabled ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
              </button>

              {!isActive ? (
                <button
                  onClick={handleStartSession}
                  className="px-10 py-5 rounded-full bg-gradient-to-r from-primary to-blue-500 text-white font-bold text-xl shadow-lg shadow-primary/30 hover:shadow-primary/50 hover:scale-105 active:scale-95 transition-all flex items-center gap-3"
                >
                  <Play className="w-6 h-6 fill-current" />
                  Start Session
                </button>
              ) : (
                <button
                  onClick={handleEndSession}
                  disabled={isCreatingSession}
                  className="px-10 py-5 rounded-full bg-white/10 border border-white/20 text-white font-bold text-xl hover:bg-white/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-3 backdrop-blur-md"
                >
                  {isCreatingSession ? (
                    <span className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Square className="w-6 h-6 fill-current" />
                  )}
                  End Session
                </button>
              )}
            </div>

            {/* Timer Display */}
            <div className="text-4xl font-display font-light text-foreground/80 tabular-nums">
              {formatTime(sessionTimer)}
            </div>
            
          </div>
        </main>
      </div>

      <StatsPanel />
      
      {currentSessionId && (
        <FeedbackModal 
          sessionId={currentSessionId} 
          isOpen={showFeedback} 
          onClose={() => setShowFeedback(false)} 
        />
      )}
    </div>
  );
}
