---
name: benchmark-checklist
description: "Trigger: benchmark, performance regression, latency, throughput. Design a repeatable measurement before claiming an optimization."
license: Apache-2.0
metadata:
  author: "CARDINAL"
  version: "0.1.0"
---

# Benchmark Checklist

## Activation Contract

Use when a change makes a performance claim or needs a reproducible baseline and comparison.

## Hard Rules

- Measure the relevant user-visible metric; do not infer performance from code appearance.
- Keep workload, environment, warm-up, sample count, and variance comparable.
- Record the exact commit or version, configuration, and command for baseline and result.
- Do not report a win when measurements are noisy, incomplete, or incomparable.

## Decision Gates

| Baseline | Action |
| --- | --- |
| Reproducible baseline exists | Run the same workload before and after the change. |
| No baseline exists | Record environment and establish a baseline before optimizing. |
| Result within measurement noise | Report inconclusive; increase samples or tighten the workload. |

## Execution Steps

1. Define the metric, workload, and success threshold.
2. Record runtime, hardware, dataset, commit, and command used.
3. Warm up consistently, collect repeated measurements, and interleave A/B runs when drift is possible.
4. Compare distributions and report uncertainty, not only a single best number.

## Output Contract

Return the benchmark protocol, baseline, result, variance, environment, and justified conclusion.

## References

None.
