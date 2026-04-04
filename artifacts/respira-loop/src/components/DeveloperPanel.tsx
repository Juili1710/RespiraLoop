/**
 * DeveloperPanel.tsx  (frontend/components)
 * ───────────────────────────────────────────
 * Floating Research & Analytics panel (bottom-right corner).
 *
 * Tabs:
 *   Live    → real-time breath metrics + ML prediction  (→ DeveloperStats)
 *   Dataset → localStorage session count + Digital Twin averages
 *   ML      → state distribution bar chart (confusion matrix)
 *
 * WHERE TO EDIT
 *   • Stats displayed  → src/components/DeveloperStats.tsx
 *   • ML labels/colors → src/ml/model.ts  (// EDIT ML MODEL HERE)
 *   • Stored data keys → src/config/appConfig.ts (storage section)
 */

import React, { useState, useEffect } from 'react';
import { SessionFeatures } from '../lib/featureExtraction';
import { MLLabel } from '../lib/analytics';
import { loadDataset, getDigitalTwin, DigitalTwin } from '../lib/analytics';
import { DeveloperStats } from './DeveloperStats';
import { FlaskConical, ChevronDown, ChevronUp, Database, BrainCircuit, Activity } from 'lucide-react';

interface DeveloperPanelProps {
  features:     SessionFeatures | null;
  mlPrediction: MLLabel | null;
  isActive:     boolean;
}

type Tab = 'live' | 'dataset' | 'ml';

export function DeveloperPanel({ features, mlPrediction, isActive }: DeveloperPanelProps) {
  const [isOpen,     setIsOpen]     = useState(false);
  const [activeTab,  setActiveTab]  = useState<Tab>('live');
  const [twin,       setTwin]       = useState<DigitalTwin | null>(null);
  const [datasetSize,setDatasetSize]= useState(0);

  useEffect(() => {
    if (isOpen) {
      setTwin(getDigitalTwin());
      setDatasetSize(loadDataset().length);
    }
  }, [isOpen]);

  return (
    <div className="fixed bottom-0 right-0 z-50 flex flex-col items-end">

      {/* Toggle button */}
      <button
        onClick={() => setIsOpen(o => !o)}
        className="flex items-center gap-2 px-4 py-2 mr-4 bg-card/80 backdrop-blur-md border border-white/10 rounded-t-xl text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
      >
        <FlaskConical className="w-3.5 h-3.5" />
        Research
        {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
      </button>

      {isOpen && (
        <div className="w-80 bg-card/95 backdrop-blur-xl border-t border-l border-white/10 shadow-2xl rounded-tl-2xl overflow-hidden">

          {/* Tab bar */}
          <div className="flex border-b border-white/10">
            {([['live', Activity], ['dataset', Database], ['ml', BrainCircuit]] as [Tab, React.ElementType][]).map(([id, Icon]) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-mono uppercase tracking-wider transition-colors ${
                  activeTab === id
                    ? 'text-primary border-b-2 border-primary -mb-px'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {id}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="p-4 max-h-80 overflow-y-auto">

            {/* LIVE — delegates to DeveloperStats component */}
            {activeTab === 'live' && (
              <DeveloperStats
                features={features}
                mlPrediction={mlPrediction}
                isActive={isActive}
              />
            )}

            {/* DATASET */}
            {activeTab === 'dataset' && (
              <div className="space-y-3">
                <MetricRow label="Stored Sessions" value={`${datasetSize}`} />
                {twin ? (
                  <>
                    <div className="pt-1 text-xs text-muted-foreground uppercase tracking-wider font-mono">
                      Digital Twin (your averages)
                    </div>
                    <MetricRow label="Sessions"      value={String(twin.sessionCount)} />
                    <MetricRow label="Avg Rate"      value={`${twin.avgBreathingRate.toFixed(2)} bpm`} />
                    <MetricRow label="Avg Lag"       value={`${twin.avgLag.toFixed(2)} s`} />
                    <MetricRow
                      label="Avg Stability"
                      value={`${(twin.avgStability * 100).toFixed(2)}%`}
                      bar={twin.avgStability}
                      barColor="#8B5CF6"
                    />
                    <div className="pt-1 text-xs text-muted-foreground uppercase tracking-wider font-mono">
                      Mode Usage
                    </div>
                    {Object.entries(twin.modeCounts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([m, c]) => (
                        <MetricRow key={m} label={m} value={`${c}×`} />
                      ))}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    No sessions recorded yet — complete a session to populate.
                  </p>
                )}
              </div>
            )}

            {/* ML — confusion matrix handled inside DeveloperStats */}
            {activeTab === 'ml' && (
              <DeveloperStats
                features={features}
                mlPrediction={mlPrediction}
                isActive={isActive}
              />
            )}

          </div>
        </div>
      )}
    </div>
  );
}

// ── Shared sub-component ───────────────────────────────────────────────────────

function MetricRow({
  label, value, bar, barColor,
}: {
  label: string;
  value: string;
  bar?: number;
  barColor?: string;
}) {
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between items-center">
        <span className="text-xs text-muted-foreground font-mono">{label}</span>
        <span className="text-xs font-mono font-medium text-foreground/85">{value}</span>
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
