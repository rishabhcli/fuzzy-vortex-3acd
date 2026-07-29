import { describe, expect, it } from "vitest";
import { computeMetrics } from "./metrics.js";

describe("computeMetrics", () => {
  it("computes perfect scores when every prediction matches gold", () => {
    const metrics = computeMetrics([
      { gold: "included", predicted: "included" },
      { gold: "ambiguous", predicted: "ambiguous" },
      { gold: "out_of_baseline", predicted: "out_of_baseline" },
    ]);
    expect(metrics.accuracy).toBe(1);
    for (const c of metrics.perClass) {
      expect(c.precision).toBe(1);
      expect(c.recall).toBe(1);
      expect(c.f1).toBe(1);
    }
  });

  it("computes known precision/recall for a confusable pair", () => {
    // 3 gold "included": 2 correctly predicted included, 1 predicted ambiguous.
    // 1 gold "ambiguous" incorrectly predicted included.
    const metrics = computeMetrics([
      { gold: "included", predicted: "included" },
      { gold: "included", predicted: "included" },
      { gold: "included", predicted: "ambiguous" },
      { gold: "ambiguous", predicted: "included" },
    ]);

    const included = metrics.perClass.find((c) => c.label === "included");
    // precision: of 3 predicted "included" (2 correct gold-included + 1 gold-ambiguous), 2 correct -> 2/3
    expect(included?.precision).toBeCloseTo(2 / 3);
    // recall: of 3 gold "included", 2 predicted included -> 2/3
    expect(included?.recall).toBeCloseTo(2 / 3);
    expect(metrics.accuracy).toBeCloseTo(2 / 4);
  });

  it("returns zero rather than NaN when a class has no predictions or support", () => {
    const metrics = computeMetrics([{ gold: "included", predicted: "included" }]);
    const outOfBaseline = metrics.perClass.find((c) => c.label === "out_of_baseline");
    expect(outOfBaseline?.precision).toBe(0);
    expect(outOfBaseline?.recall).toBe(0);
    expect(outOfBaseline?.f1).toBe(0);
    expect(outOfBaseline?.support).toBe(0);
  });
});
