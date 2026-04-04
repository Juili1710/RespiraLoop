import React, { useState, useEffect } from 'react';
import { SessionFeatures } from '../lib/featureExtraction';
import { MLLabel, ML_LABEL_COLORS, ML_LABEL_DESC, signalQualityScore } from '../ml/model';
import { loadDataset, getDigitalTwin, DigitalTwin, buildConfusionMatrix, getConfusionLog } from '../lib/analytics';
import { FlaskConical, ChevronDown, ChevronUp, Database, BrainCircuit, Activity } from 'lucide-react';

interface DeveloperPanelProps {
  features: SessionFeatures | null;
  mlPrediction: MLLabel | null;
  isActive: boolean;
}

type Tab = 'live' | 'dataset' | 'ml';

export function DeveloperPanel({ features, mlPrediction, isActive }: DeveloperPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('live');
  const [twin, setTwin] = useState<DigitalTwin | null>(null);
  const [datasetSize, setDatasetSize] = useState(0);
  const [confusionCounts, setConfusionCounts] = useState<Record<MLLabel, number>>({ calm: 0, alert: 0, fatigue: 0, stress: 0 });

  useEffect(() => {
    if (isOpen) {
      setTwin(getDigitalTwin());
      setDatasetSize(loadDataset().length);
      setConfusionCounts(buildConfusionMatrix(getConfusionLog()));
    }
  }, [isOpen]);

  const quality = features ? signalQualityScore(features) : null;

  return (
    <div className="fixed bottom-0 right-0 z-50 flex flex-col items-end">
      {/* Toggle Button */}
      <button
        onClick={() => setIsOpen(o => !o)}
        className="flex items-center gap-2 px-4 py-2 mr-4 mb-0 bg-card/80 backdrop-blur-md border border-white/10 rounded-t-xl text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
      >
        <FlaskConical className="w-3.5 h-3.5" />
        Research
        {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
      </button>

      {isOpen && (
        <div className="w-80 bg-card/95 backdrop-blur-xl border-t border-l border-white/10 shadow-2xl rounded-tl-2xl overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-white/10">
            {([['live', Activity], ['dataset', Database], ['ml', BrainCircuit]] as [Tab, React.ElementType][]).map(([id, Icon]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-mono uppercase tracking-wider transition-colors ${
                  activeTab === id ? 'text-primary border-b-2 border-primary -mb-px' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {id}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-3 max-h-72 overflow-y-auto">

            {/* LIVE TAB */}
            {activeTab === 'live' && (
              <>
                <MetricRow label="Status" value={isActive ? '● RECORDING' : '○ IDLE'} color={isActive ? '#14B8A6' : undefined} />
                <MetricRow label="Breath Rate"     value={features ? `${features.breathingRate.toFixed(1)} bpm`  : '—'} />
                <MetricRow label="Inhale Dur."     value={features ? `${features.inhaleDuration.toFixed(2)}s`    : '—'} />
                <MetricRow label="Exhale Dur."     value={features ? `${features.exhaleDuration.toFixed(2)}s`    : '—'} />
                <MetricRow label="Hold Dur."       value={features ? `${features.holdDuration.toFixed(2)}s`      : '—'} />
                <MetricRow label="Amplitude Var."  value={features ? features.amplitudeVariance.toFixed(4)       : '—'} />
                <MetricRow label="Lag from Ref."   value={features ? `${features.lagFromReference.toFixed(2)}s`  : '—'} />
                <MetricRow
                  label="Stability"
                  value={features ? `${(features.stabilityScore * 100).toFixed(0)}%` : '—'}
                  bar={features?.stabilityScore}
                  barColor="#14B8A6"
                />
                {quality !== null && (
                  <MetricRow
                    label="Signal Quality"
                    value={`${quality}/100`}
                    bar={quality / 100}
                    barColor="#3B82F6"
                  />
                )}
              </>
            )}

            {/* DATASET TAB */}
            {activeTab === 'dataset' && (
              <>
                <MetricRow label="Dataset Size" value={`${datasetSize} sessions`} />
                {twin ? (
                  <>
                    <div className="pt-1 pb-0.5 text-xs text-muted-foreground uppercase tracking-wider font-mono">Digital Twin</div>
                    <MetricRow label="Sessions"       value={String(twin.sessionCount)} />
                    <MetricRow label="Avg Rate"       value={`${twin.avgBreathingRate.toFixed(2)} bpm`} />
                    <MetricRow label="Avg Lag"        value={`${twin.avgLag.toFixed(2)}s`} />
                    <MetricRow
                      label="Avg Stability"
                      value={`${(twin.avgStability * 100).toFixed(0)}%`}
                      bar={twin.avgStability}
                      barColor="#8B5CF6"
                    />
                    <div className="pt-1 pb-0.5 text-xs text-muted-foreground uppercase tracking-wider font-mono">Mode Usage</div>
                    {Object.entries(twin.modeCounts).sort((a,b) => b[1]-a[1]).map(([m, c]) => (
                      <MetricRow key={m} label={m} value={`${c}×`} />
                    ))}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No sessions recorded yet.</p>
                )}
              </>
            )}

            {/* ML TAB */}
            {activeTab === 'ml' && (
              <>
                <div className="pt-1 pb-0.5 text-xs text-muted-foreground uppercase tracking-wider font-mono">Current Prediction</div>
                {mlPrediction ? (
                  <div
                    className="px-3 py-2 rounded-lg font-mono text-sm font-bold uppercase tracking-wider"
                    style={{ background: ML_LABEL_COLORS[mlPrediction] + '22', color: ML_LABEL_COLORS[mlPrediction], border: `1px solid ${ML_LABEL_COLORS[mlPrediction]}44` }}
                  >
                    {mlPrediction}
                    <div className="text-xs font-normal mt-0.5 normal-case tracking-normal" style={{ color: ML_LABEL_COLORS[mlPrediction] + 'BB' }}>
                      {ML_LABEL_DESC[mlPrediction]}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">Start a session to get predictions.</p>
                )}

                <div className="pt-1 pb-0.5 text-xs text-muted-foreground uppercase tracking-wider font-mono">State Distribution</div>
                {(['calm', 'alert', 'fatigue', 'stress'] as MLLabel[]).map(label => {
                  const total = Object.values(confusionCounts).reduce((a, b) => a + b, 0);
                  const frac = total > 0 ? confusionCounts[label] / total : 0;
                  return (
                    <MetricRow
                      key={label}
                      label={label}
                      value={`${confusionCounts[label]}`}
                      bar={frac}
                      barColor={ML_LABEL_COLORS[label]}
                    />
                  );
                })}

                <div className="pt-2 text-xs text-muted-foreground italic">
                  Classifier: threshold-based. Enough sessions needed to calibrate.
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricRow({
  label,
  value,
  color,
  bar,
  barColor,
}: {
  label: string;
  value: string;
  color?: string;
  bar?: number;
  barColor?: string;
}) {
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between items-center">
        <span className="text-xs text-muted-foreground font-mono">{label}</span>
        <span className="text-xs font-mono font-medium" style={{ color: color || 'rgba(255,255,255,0.85)' }}>
          {value}
        </span>
      </div>
      {bar !== undefined && (
        <div className="w-full h-1 rounded-full bg-white/10">
          <div
            className="h-1 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, bar * 100).toFixed(1)}%`, background: barColor || '#fff' }}
          />
        </div>
      )}
    </div>
  );
}
