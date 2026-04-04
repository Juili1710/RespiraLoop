/**
 * analytics.ts  (frontend/lib)
 * ──────────────────────────────
 * Research data layer: dataset, digital twin, sound log, confusion matrix.
 * All data is persisted to localStorage so it survives page refreshes.
 *
 * WHERE TO EDIT
 *   • Storage keys         → constants below (DATASET_KEY, etc.)
 *                            or centrally in src/config/appConfig.ts (storage section)
 *   • ML label types       → export type MLLabel (line ~99)
 *   • Digital Twin formula → _updateDigitalTwin() — uses rolling average
 */
import { SessionFeatures, StoredFeatures, SoundRatings } from './featureExtraction';

const DATASET_KEY    = 'respiraloop_dataset';
const TWIN_KEY       = 'respiraloop_digital_twin';
const SOUND_LOG_KEY  = 'respiraloop_sound_log';

export interface DigitalTwin {
  avgBreathingRate: number;
  avgLag:          number;
  avgStability:    number;
  sessionCount:    number;
  modeCounts:      Record<string, number>;
}

// ── Dataset ────────────────────────────────────────────────────────────────

export function saveSessionFeatures(
  features: SessionFeatures,
  mode: string,
  soundRatings?: SoundRatings,
) {
  const dataset = loadDataset();
  const entry: StoredFeatures = {
    ...features,
    mode,
    timestamp: new Date().toISOString(),
    soundRatings,
  };
  dataset.push(entry);
  try {
    localStorage.setItem(DATASET_KEY, JSON.stringify(dataset));
  } catch {}
  _updateDigitalTwin(features, mode);
}

export function loadDataset(): StoredFeatures[] {
  try {
    return JSON.parse(localStorage.getItem(DATASET_KEY) || '[]');
  } catch {
    return [];
  }
}

// ── Digital Twin ────────────────────────────────────────────────────────────

export function getDigitalTwin(): DigitalTwin | null {
  try {
    return JSON.parse(localStorage.getItem(TWIN_KEY) || 'null');
  } catch {
    return null;
  }
}

function _updateDigitalTwin(features: SessionFeatures, mode: string) {
  const current: DigitalTwin = getDigitalTwin() ?? {
    avgBreathingRate: 0,
    avgLag:          0,
    avgStability:    0,
    sessionCount:    0,
    modeCounts:      {},
  };
  const n = current.sessionCount + 1;
  current.avgBreathingRate = +(((current.avgBreathingRate * (n - 1)) + features.breathingRate) / n).toFixed(2);
  current.avgLag           = +(((current.avgLag          * (n - 1)) + features.lagFromReference) / n).toFixed(2);
  current.avgStability     = +(((current.avgStability    * (n - 1)) + features.stabilityScore)   / n).toFixed(2);
  current.sessionCount     = n;
  current.modeCounts[mode] = (current.modeCounts[mode] || 0) + 1;
  try {
    localStorage.setItem(TWIN_KEY, JSON.stringify(current));
  } catch {}
}

// ── Sound Research Log ──────────────────────────────────────────────────────

export interface SoundLogEntry {
  mode: string;
  ratings: SoundRatings;
  timestamp: string;
}

export function saveSoundRatings(mode: string, ratings: SoundRatings) {
  const log: SoundLogEntry[] = getSoundLog();
  log.push({ mode, ratings, timestamp: new Date().toISOString() });
  try {
    localStorage.setItem(SOUND_LOG_KEY, JSON.stringify(log));
  } catch {}
}

export function getSoundLog(): SoundLogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(SOUND_LOG_KEY) || '[]');
  } catch {
    return [];
  }
}

// ── Confusion Matrix (future ML) ────────────────────────────────────────────

export type MLLabel = 'calm' | 'alert' | 'fatigue' | 'stress';

export interface ConfusionEntry {
  predicted: MLLabel;
  timestamp: string;
}

const CM_KEY = 'respiraloop_confusion';

export function logConfusionEntry(predicted: MLLabel) {
  const log: ConfusionEntry[] = getConfusionLog();
  log.push({ predicted, timestamp: new Date().toISOString() });
  try { localStorage.setItem(CM_KEY, JSON.stringify(log)); } catch {}
}

export function getConfusionLog(): ConfusionEntry[] {
  try { return JSON.parse(localStorage.getItem(CM_KEY) || '[]'); } catch { return []; }
}

export function buildConfusionMatrix(log: ConfusionEntry[]): Record<MLLabel, number> {
  const counts: Record<MLLabel, number> = { calm: 0, alert: 0, fatigue: 0, stress: 0 };
  for (const e of log) counts[e.predicted]++;
  return counts;
}
