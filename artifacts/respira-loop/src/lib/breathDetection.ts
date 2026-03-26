export type BreathState = 'inhale' | 'exhale' | 'hold';

const HOLD_THRESHOLD = 0.02;
const SMOOTHING_FACTOR = 0.1;
const PREV_WEIGHT = 0.9;

export class BreathDetector {
  private smoothedAmplitude = 0;
  private prevSmoothed = 0;
  private state: BreathState = 'hold';

  update(rawAmplitude: number): { state: BreathState; smoothed: number } {
    // Exponential moving average: smoothed = 0.9 * prev + 0.1 * current
    this.smoothedAmplitude = PREV_WEIGHT * this.smoothedAmplitude + SMOOTHING_FACTOR * rawAmplitude;

    const delta = this.smoothedAmplitude - this.prevSmoothed;
    this.prevSmoothed = this.smoothedAmplitude;

    if (this.smoothedAmplitude < HOLD_THRESHOLD) {
      this.state = 'hold';
    } else if (delta > 0.001) {
      this.state = 'inhale';
    } else if (delta < -0.001) {
      this.state = 'exhale';
    }
    // else: keep previous state (debounce)

    return { state: this.state, smoothed: this.smoothedAmplitude };
  }

  reset() {
    this.smoothedAmplitude = 0;
    this.prevSmoothed = 0;
    this.state = 'hold';
  }
}
