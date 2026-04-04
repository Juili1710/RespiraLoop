/**
 * model.ts  (frontend/ml)
 * ────────────────────────
 * In-browser breath state classifier.
 *
 * WHERE TO EDIT
 * ┌────────────────────────────────────────────────────────────────────────┐
 * │  // EDIT ML MODEL HERE                                                 │
 * │  • Change classification thresholds in classifyBreathState() below     │
 * │  • All threshold values can also be tuned centrally in:                │
 * │    src/config/appConfig.ts  →  APP_CONFIG.ml                           │
 * │  • To replace with a trained model: swap classifyBreathState() body    │
 * │    with your logistic regression / neural network inference code        │
 * └────────────────────────────────────────────────────────────────────────┘
 *
 * CLASSES
 *   calm    — relaxed, regulated breathing
 *   alert   — fast, engaged breathing
 *   fatigue — slow or shallow breathing
 *   stress  — irregular, high-variance breathing
 *
 * CURRENT ALGORITHM
 *   Threshold-based classifier using three features:
 *     breathingRate, amplitudeVariance, stabilityScore
 *   A true ML model (logistic regression, k-NN, decision tree) can be dropped
 *   in by replacing classifyBreathState() with model.predict(featureVector).
 */

import { SessionFeatures } from '../lib/featureExtraction';
import { MLLabel } from '../lib/analytics';

// Log once on module load so developers can confirm the classifier is active
console.log('[RespiraLoop] ML classifier initialized (threshold-based, 4 classes)');

// ── EDIT ML MODEL HERE ───────────────────────────────────────────────────────

/** Colour associated with each ML label (used by DeveloperPanel and badge). */
export const ML_LABEL_COLORS: Record<MLLabel, string> = {
  calm:    '#14B8A6',
  alert:   '#F59E0B',
  fatigue: '#8B5CF6',
  stress:  '#EF4444',
};

/** Short description shown in the Research panel. */
export const ML_LABEL_DESC: Record<MLLabel, string> = {
  calm:    'Regulated, relaxed breath pattern',
  alert:   'Fast, engaged breathing detected',
  fatigue: 'Slow or shallow breath pattern',
  stress:  'Irregular, high-variance breathing',
};

/**
 * Classify the current breath state from extracted session features.
 *
 * // EDIT ML MODEL HERE — change thresholds or swap the body for a real model
 *
 * Decision order (priority from highest to lowest):
 *   1. stress  — irregular breathing (high variance or low stability)
 *   2. alert   — fast breathing rate
 *   3. fatigue — very slow or very shallow breathing
 *   4. calm    — everything else
 */
export function classifyBreathState(features: SessionFeatures): MLLabel {
  const { breathingRate, amplitudeVariance, stabilityScore } = features;

  // EDIT ML MODEL HERE — tune these thresholds
  if (amplitudeVariance > 0.04 || stabilityScore < 0.35) return 'stress';
  if (breathingRate > 18)                                  return 'alert';
  if (breathingRate < 7 || (breathingRate < 10 && amplitudeVariance < 0.004)) return 'fatigue';
  return 'calm';
}

// ── END EDIT ML MODEL HERE ───────────────────────────────────────────────────

/**
 * Composite signal quality score [0–100].
 * Combines stability (50%), responsiveness / lag (30%), and low noise (20%).
 */
export function signalQualityScore(features: SessionFeatures): number {
  const stabilityPart = features.stabilityScore                              * 50;
  const lagPart       = Math.max(0, 1 - features.lagFromReference / 3)      * 30;
  const variancePart  = Math.max(0, 1 - features.amplitudeVariance * 15)    * 20;
  return Math.round(stabilityPart + lagPart + variancePart);
}

/**
 * Format a duration value using .toFixed(2) for consistent display.
 * Used throughout the developer stats panels.
 */
export function formatDuration(seconds: number): string {
  return seconds.toFixed(2) + ' s';
}
