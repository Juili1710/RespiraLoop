import { SessionFeatures } from '../lib/featureExtraction';
import { MLLabel } from '../lib/analytics';

/**
 * Simple threshold-based classifier for real-time breath state.
 * Trained thresholds from breathing research baselines.
 *
 * Classes:
 *   calm    — relaxed, regulated breathing
 *   alert   — fast, engaged breathing
 *   fatigue — slow, shallow breathing
 *   stress  — irregular, high-variance breathing
 */
export function classifyBreathState(features: SessionFeatures): MLLabel {
  const { breathingRate, amplitudeVariance, stabilityScore, inhaleDuration, exhaleDuration } = features;

  // Stress: high variance or poor stability
  if (amplitudeVariance > 0.04 || stabilityScore < 0.35) {
    return 'stress';
  }

  // Alert: fast breathing (> 18 bpm)
  if (breathingRate > 18) {
    return 'alert';
  }

  // Fatigue: very slow or very shallow
  if (breathingRate < 7 || (breathingRate < 10 && amplitudeVariance < 0.004)) {
    return 'fatigue';
  }

  // Calm: good rate, reasonable variance, decent stability
  return 'calm';
}

export const ML_LABEL_COLORS: Record<MLLabel, string> = {
  calm:    '#14B8A6',
  alert:   '#F59E0B',
  fatigue: '#8B5CF6',
  stress:  '#EF4444',
};

export const ML_LABEL_DESC: Record<MLLabel, string> = {
  calm:    'Regulated, relaxed breath pattern',
  alert:   'Fast, engaged breathing',
  fatigue: 'Slow or shallow breath pattern',
  stress:  'Irregular, high-variance breathing',
};

/**
 * Calculate F1-like signal quality score [0..100] based on features.
 */
export function signalQualityScore(features: SessionFeatures): number {
  const stabilityPart  = features.stabilityScore * 50;
  const lagPart        = Math.max(0, 1 - features.lagFromReference / 3) * 30;
  const variancePart   = Math.max(0, 1 - features.amplitudeVariance * 15) * 20;
  return Math.round(stabilityPart + lagPart + variancePart);
}
