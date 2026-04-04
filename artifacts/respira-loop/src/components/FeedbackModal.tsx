import React, { useState } from 'react';
import { useSubmitFeedback } from "@workspace/api-client-react";
import { Star, Share2, Check, X, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../hooks/use-toast';
import { saveSoundRatings } from '../lib/analytics';
import { SoundRatings } from '../lib/featureExtraction';

interface FeedbackModalProps {
  sessionId: number;
  mode: string;
  isOpen: boolean;
  onClose: () => void;
}

const SOUND_DIMENSIONS: { key: keyof SoundRatings; label: string; low: string; high: string }[] = [
  { key: 'pleasantness', label: 'Pleasantness', low: 'Harsh', high: 'Soothing' },
  { key: 'calmness',     label: 'Calmness',     low: 'Agitating', high: 'Calming' },
  { key: 'annoyance',    label: 'Annoyance',    low: 'Not annoying', high: 'Very annoying' },
  { key: 'clarity',      label: 'Clarity',      low: 'Muddy', high: 'Crystal clear' },
  { key: 'immersion',    label: 'Immersion',    low: 'Distant', high: 'Deeply immersive' },
];

export function FeedbackModal({ sessionId, mode, isOpen, onClose }: FeedbackModalProps) {
  const [step, setStep] = useState<'session' | 'sound'>('session');
  const [rating, setRating] = useState(0);
  const [recommend, setRecommend] = useState<boolean | null>(null);
  const [soundRatings, setSoundRatings] = useState<Partial<SoundRatings>>({});
  const { mutate: submitFeedback, isPending } = useSubmitFeedback();
  const { toast } = useToast();

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({ title: "Link copied!", description: "Share RespiraLoop with your friends." });
  };

  const handleSessionSubmit = () => {
    if (rating === 0 || recommend === null) {
      toast({ title: "Incomplete", description: "Please provide both rating and recommendation.", variant: "destructive" });
      return;
    }
    submitFeedback(
      { data: { sessionId, ratingHelpful: rating, wouldRecommend: recommend } },
      {
        onSuccess: () => setStep('sound'),
        onError: () => {
          toast({ title: "Error", description: "Could not submit feedback.", variant: "destructive" });
        },
      }
    );
  };

  const handleSoundSubmit = () => {
    const complete = SOUND_DIMENSIONS.every(d => soundRatings[d.key] !== undefined);
    if (!complete) {
      toast({ title: "Incomplete", description: "Please rate all sound dimensions.", variant: "destructive" });
      return;
    }
    saveSoundRatings(mode, soundRatings as SoundRatings);
    toast({ title: "Thank you! 🎵", description: "Sound research data saved." });
    onClose();
  };

  const handleClose = () => {
    if (step === 'sound') {
      // Save partial ratings if user closes
      const complete = SOUND_DIMENSIONS.every(d => soundRatings[d.key] !== undefined);
      if (complete) saveSoundRatings(mode, soundRatings as SoundRatings);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-background/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="glass-panel w-full max-w-md p-8 rounded-3xl relative"
          >
            <button
              onClick={handleClose}
              className="absolute top-4 right-4 p-2 text-muted-foreground hover:text-foreground hover:bg-white/10 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Step indicator */}
            <div className="flex items-center gap-2 mb-6">
              {(['session', 'sound'] as const).map((s, i) => (
                <React.Fragment key={s}>
                  <div className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${step === s ? 'bg-primary text-white' : i < ['session','sound'].indexOf(step) ? 'bg-primary/40 text-primary' : 'bg-white/10 text-muted-foreground'}`}>
                    {i + 1}
                  </div>
                  {i < 1 && <div className="flex-1 h-px bg-white/10" />}
                </React.Fragment>
              ))}
            </div>

            {/* Step 1: Session Feedback */}
            {step === 'session' && (
              <>
                <div className="text-center mb-8">
                  <h2 className="text-2xl font-bold font-display mb-2">Session Complete</h2>
                  <p className="text-muted-foreground">How did this breathing exercise feel?</p>
                </div>

                <div className="space-y-8">
                  <div className="flex flex-col items-center">
                    <label className="text-sm font-medium mb-3 uppercase tracking-wider text-muted-foreground">Was this helpful?</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          onClick={() => setRating(star)}
                          className={`p-2 transition-all ${rating >= star ? 'text-yellow-400 scale-110' : 'text-muted-foreground hover:text-yellow-400/50'}`}
                        >
                          <Star className="w-8 h-8" fill={rating >= star ? 'currentColor' : 'none'} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-center">
                    <label className="text-sm font-medium mb-3 uppercase tracking-wider text-muted-foreground">Would you recommend it?</label>
                    <div className="flex gap-4">
                      <button
                        onClick={() => setRecommend(true)}
                        className={`px-6 py-3 rounded-xl flex items-center gap-2 font-medium transition-all ${recommend === true ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'bg-white/5 hover:bg-white/10 border border-white/10'}`}
                      >
                        <Check className="w-5 h-5" /> Yes
                      </button>
                      <button
                        onClick={() => setRecommend(false)}
                        className={`px-6 py-3 rounded-xl flex items-center gap-2 font-medium transition-all ${recommend === false ? 'bg-destructive text-destructive-foreground' : 'bg-white/5 hover:bg-white/10 border border-white/10'}`}
                      >
                        <X className="w-5 h-5" /> No
                      </button>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-white/10 flex gap-4">
                    <button
                      onClick={handleSessionSubmit}
                      disabled={isPending || rating === 0 || recommend === null}
                      className="flex-1 flex items-center justify-center gap-2 bg-white text-background py-4 rounded-xl font-bold text-lg hover:bg-white/90 disabled:opacity-50 transition-all"
                    >
                      {isPending ? 'Saving...' : 'Next'}
                      {!isPending && <ChevronRight className="w-5 h-5" />}
                    </button>
                    <button onClick={handleShare} className="p-4 bg-white/5 rounded-xl border border-white/10 hover:bg-white/10 transition-colors">
                      <Share2 className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Step 2: Sound Research */}
            {step === 'sound' && (
              <>
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold font-display mb-1">Sound Research</h2>
                  <p className="text-sm text-muted-foreground">Help us tune the soundscape. Rate each dimension 1–5.</p>
                </div>

                <div className="space-y-4">
                  {SOUND_DIMENSIONS.map(({ key, label, low, high }) => (
                    <div key={key}>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-medium">{label}</span>
                        <span className="text-xs text-muted-foreground">{soundRatings[key] ? `${soundRatings[key]}/5` : '—'}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-muted-foreground w-20 text-right shrink-0">{low}</span>
                        <div className="flex gap-1 flex-1 justify-center">
                          {[1, 2, 3, 4, 5].map(v => (
                            <button
                              key={v}
                              onClick={() => setSoundRatings(r => ({ ...r, [key]: v }))}
                              className={`w-8 h-8 rounded-lg text-sm font-bold transition-all ${soundRatings[key] === v ? 'bg-primary text-white scale-110' : 'bg-white/10 text-muted-foreground hover:bg-white/20'}`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                        <span className="text-xs text-muted-foreground w-20 shrink-0">{high}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-6 border-t border-white/10 mt-6">
                  <button
                    onClick={handleSoundSubmit}
                    className="w-full bg-primary text-white py-4 rounded-xl font-bold text-lg hover:bg-primary/90 transition-all"
                  >
                    Submit Research Data
                  </button>
                  <button onClick={handleClose} className="w-full text-center text-sm text-muted-foreground mt-3 hover:text-foreground transition-colors">
                    Skip for now
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
