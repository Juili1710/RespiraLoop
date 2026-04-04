/**
 * DeveloperStats.tsx  (frontend/components)
 * ───────────────────────────────────────────
 * Focused developer statistics panel.
 *
 * Displays four key research metrics in real time:
 *   • Signal quality / accuracy score
 *   • Confusion matrix (ML state distribution)
 *   • Lag from reference (responsiveness)
 *   • Noise level (amplitude variance)
 *
 * WHERE TO EDIT
 *   • Add new metrics  → add a <StatBlock> below
 *   • Change thresholds → src/config/appConfig.ts (ml section)
 *   • Change ML labels → src/ml/model.ts          (// EDIT ML MODEL HERE)
 */

import React from 'react';
import { SessionFeatures } from '../lib/featureExtraction';
import { MLLabel, ML_LABEL_COLORS, signalQualityScore } from '../ml/model';
import { buildConfusionMatrix, getConfusionLog } from '../lib/analytics';

interface DeveloperStatsProps {
  features: SessionFeatures | null;
  mlPrediction: MLLabel | null;
  isActive: boolean;
}

export function DeveloperStats({ features, mlPrediction, isActive }: DeveloperStatsProps) {
  const quality = features ? signalQualityScore(features) : null;
  const confusionCounts = buildConfusionMatrix(getConfusionLog());
  const totalPredictions = Object.values(confusionCounts).reduce((a, b) => a + b, 0);

  const noiseLevel = features
    ? (features.amplitudeVariance * 1000).toFixed(2) + ' ‰'
    : '—';

  const lag = features
    ? features.lagFromReference.toFixed(2) + ' s'
    : '—';

  const accuracy = quality !== null
    ? quality.toFixed(2) + ' / 100'
    : '—';

  return (
    <div className="grid grid-cols-2 gap-3">

      {/* Accuracy / Signal Quality */}
      <StatBlock
        label="Signal Quality"
        value={accuracy}
        sub={isActive ? 'live' : 'idle'}
        bar={quality !== null ? quality / 100 : undefined}
        barColor="#3B82F6"
      />

      {/* Lag */}
      <StatBlock
        label="Reference Lag"
        value={lag}
        sub="avg seconds behind"
        bar={features ? Math.max(0, 1 - features.lagFromReference / 4) : undefined}
        barColor="#14B8A6"
      />

      {/* Noise level */}
      <StatBlock
        label="Noise Level"
        value={noiseLevel}
        sub="amplitude variance"
        bar={features ? Math.max(0, 1 - features.amplitudeVariance * 20) : undefined}
        barColor="#8B5CF6"
        invertBar
      />

      {/* Breathing rate */}
      <StatBlock
        label="Breath Rate"
        value={features ? features.breathingRate.toFixed(2) + ' bpm' : '—'}
        sub={mlPrediction ? mlPrediction : 'no prediction'}
        labelColor={mlPrediction ? ML_LABEL_COLORS[mlPrediction] : undefined}
      />

      {/* Confusion matrix — full width */}
      <div className="col-span-2">
        <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-2">
          ML State Distribution
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(['calm', 'alert', 'fatigue', 'stress'] as MLLabel[]).map(label => {
            const count = confusionCounts[label];
            const pct   = totalPredictions > 0 ? (count / totalPredictions) * 100 : 0;
            return (
              <div key={label} className="flex flex-col items-center gap-1">
                <div
                  className="w-full rounded"
                  style={{
                    height: '40px',
                    background: ML_LABEL_COLORS[label] + '22',
                    border: `1px solid ${ML_LABEL_COLORS[label]}44`,
                    display: 'flex',
                    alignItems: 'flex-end',
                  }}
                >
                  <div
                    className="w-full rounded transition-all duration-500"
                    style={{
                      height: `${pct}%`,
                      background: ML_LABEL_COLORS[label] + '99',
                      minHeight: count > 0 ? '4px' : 0,
                    }}
                  />
                </div>
                <span className="text-xs font-mono" style={{ color: ML_LABEL_COLORS[label] }}>
                  {label}
                </span>
                <span className="text-xs text-muted-foreground">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}

// ── Sub-component ─────────────────────────────────────────────────────────────

function StatBlock({
  label,
  value,
  sub,
  bar,
  barColor,
  invertBar,
  labelColor,
}: {
  label: string;
  value: string;
  sub?: string;
  bar?: number;
  barColor?: string;
  invertBar?: boolean;
  labelColor?: string;
}) {
  return (
    <div className="rounded-xl p-3 space-y-1.5" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
      <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider">{label}</div>
      <div className="text-base font-mono font-bold" style={{ color: labelColor || 'rgba(255,255,255,0.9)' }}>
        {value}
      </div>
      {sub && (
        <div className="text-xs text-muted-foreground">{sub}</div>
      )}
      {bar !== undefined && (
        <div className="w-full h-1 rounded-full bg-white/10">
          <div
            className="h-1 rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, (invertBar ? 1 - bar : bar) * 100).toFixed(1)}%`,
              background: barColor || '#fff',
            }}
          />
        </div>
      )}
    </div>
  );
}
