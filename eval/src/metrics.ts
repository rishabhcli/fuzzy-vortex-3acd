import type { ClassificationLabel } from "@scopesignal/contracts";

export const LABELS: ClassificationLabel[] = ["included", "ambiguous", "out_of_baseline"];

export interface LabeledPrediction {
  gold: ClassificationLabel;
  predicted: ClassificationLabel;
}

export interface PerClassMetric {
  label: ClassificationLabel;
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface ConfusionMatrix {
  /** confusion[gold][predicted] = count */
  matrix: Record<ClassificationLabel, Record<ClassificationLabel, number>>;
}

export interface SystemMetrics {
  accuracy: number;
  perClass: PerClassMetric[];
  confusion: ConfusionMatrix;
  macroF1: number;
}

function safeDiv(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

export function computeMetrics(predictions: LabeledPrediction[]): SystemMetrics {
  const confusion: ConfusionMatrix["matrix"] = {
    included: { included: 0, ambiguous: 0, out_of_baseline: 0 },
    ambiguous: { included: 0, ambiguous: 0, out_of_baseline: 0 },
    out_of_baseline: { included: 0, ambiguous: 0, out_of_baseline: 0 },
  };

  for (const p of predictions) {
    confusion[p.gold][p.predicted] += 1;
  }

  let correct = 0;
  for (const label of LABELS) correct += confusion[label][label];
  const accuracy = safeDiv(correct, predictions.length);

  const perClass: PerClassMetric[] = LABELS.map((label) => {
    const tp = confusion[label][label];
    const predictedCount = LABELS.reduce((sum, gold) => sum + confusion[gold][label], 0);
    const actualCount = LABELS.reduce((sum, pred) => sum + confusion[label][pred], 0);
    const precision = safeDiv(tp, predictedCount);
    const recall = safeDiv(tp, actualCount);
    const f1 = safeDiv(2 * precision * recall, precision + recall);
    return { label, precision, recall, f1, support: actualCount };
  });

  const macroF1 = safeDiv(
    perClass.reduce((sum, c) => sum + c.f1, 0),
    perClass.length,
  );

  return { accuracy, perClass, confusion: { matrix: confusion }, macroF1 };
}
