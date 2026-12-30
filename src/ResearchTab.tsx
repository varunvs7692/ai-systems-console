import { useCallback, useEffect, useState } from "react";
import { safeParseJsonObject } from "./telemetry";

interface ResearchTabProps {
  forgeUrl: string;
  ragUrl: string;
  loraUrl: string;
}

interface ScalingPoint {
  arm_name: string;
  rollout_budget: number;
  pass_rate: number;
  mean_tokens: number;
  p50_latency_ms: number;
}

interface BeirArm {
  dataset: string;
  arm_name: string;
  corpus_docs: number;
  num_queries: number;
  recall_at_10: number;
  mrr_at_10: number;
  ndcg_at_10: number;
  p50_latency_ms: number;
}

interface JudgeCal {
  backend: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  cohen_kappa: number;
}

interface VerifierArm {
  model_kind: string;
  roc_auc: number;
  f1: number;
  brier_score: number;
  ece_5bin: number;
  top1_selection_pass_rate: number;
  random_baseline_pass_rate: number;
}

interface PretrainPoint {
  scale_name: string;
  params: number;
  compute_flops: number;
  val_loss: number;
  val_perplexity: number;
}

interface PrecisionPoint {
  precision: string;
  bits_per_weight: number;
  weight_mb: number;
  memory_reduction_x: number;
  heldout_perplexity: number;
  decode_tokens_per_sec: number;
}

interface BootstrapComparison {
  label: string;
  meanDelta: number;
  ciLow: number;
  ciHigh: number;
  pValue: number;
  significant: boolean;
}

interface ResearchSnapshot {
  sourceLabel: string;
  scalingCurve: ScalingPoint[];
  liveGeminiSingle3SeedPass: number;
  liveGeminiSingleSeed42Pass: number;
  liveGeminiSingleSeed42Tokens: number;
  liveGeminiMultiSeed42Pass: number;
  liveGeminiMultiSeed42Tokens: number;
  verifierArms: VerifierArm[];
  verifierAuc: number;
  verifierTop1: number;
  verifierRandom: number;
  memoryOffPass: number;
  memoryOnPass: number;
  memoryTokensDelta: number;
  neuralBasePassAt4: number;
  neuralBaseFormatRate: number;
  contrastiveTriples: number;
  contrastiveLossInit: number;
  contrastiveLossFinal: number;
  scifactBeforeNdcg: number;
  scifactAfterNdcg: number;
  scifactRandomNdcg: number;
  scifactBeforeMrr: number;
  scifactAfterMrr: number;
  bootstrapComparisons: BootstrapComparison[];
  llmHydeBgeDenseNdcg: number;
  llmHydeTemplateDenseNdcg: number;
  llmHydeGeminiDenseNdcg: number;
  llmHydeBgeCeNdcg: number;
  llmHydeGeminiCeNdcg: number;
  beirMulti: BeirArm[];
  judgeCal: JudgeCal[];
  flywheelTrainCount: number;
  flywheelHeldoutCount: number;
  flywheelDpoRollouts: number;
  flywheelBaseNll: number;
  flywheelSftNll: number;
  flywheelDpoNll: number;
  flywheelBasePpl: number;
  flywheelSftPpl: number;
  flywheelDpoPpl: number;
  flywheelBaseJsonRate: number;
  flywheelSftJsonRate: number;
  flywheelDpoJsonRate: number;
  flywheelSftFileMatch: number;
  flywheelSftAstValid: number;
  flywheelDpoMargin: number;
  flywheelDpoAcc: number;
  grpoSftReward: number;
  grpoSftJson: number;
  grpoSftKl: number;
  grpoPureSparseReward: number;
  grpoPureDenseReward: number;
  grpoPureDenseKl: number;
  pretrainAlpha: number;
  pretrainR2: number;
  pretrainPoints: PretrainPoint[];
  precisionPoints: PrecisionPoint[];
  gqaKvReduction: number;
  pagedSavingsX: number;
  paddingEliminatedPct: number;
  unifiedTps: number;
}

const RECORDED_SNAPSHOT: ResearchSnapshot = {
  sourceLabel: "Recorded v2 Fallback Snapshot (CPU + Live Gemini-3.5-Flash-Lite)",
  scalingCurve: [
    {
      arm_name: "Live Gemini Single-Agent (3 seeds mean)",
      rollout_budget: 1,
      pass_rate: 0.7778,
      mean_tokens: 7133.6,
      p50_latency_ms: 25537.14,
    },
    {
      arm_name: "Live Gemini Single-Agent (Seed 42)",
      rollout_budget: 1,
      pass_rate: 0.75,
      mean_tokens: 7087.1,
      p50_latency_ms: 25587.25,
    },
    {
      arm_name: "Live Gemini Multi-Agent + Critic (Seed 42)",
      rollout_budget: 1,
      pass_rate: 1.0,
      mean_tokens: 11984.6,
      p50_latency_ms: 33750.54,
    },
    {
      arm_name: "Single-Agent ReAct Architecture",
      rollout_budget: 1,
      pass_rate: 0.5833,
      mean_tokens: 3054.3,
      p50_latency_ms: 4339.35,
    },
    {
      arm_name: "Best-of-N Swarm (N=3)",
      rollout_budget: 3,
      pass_rate: 1.0,
      mean_tokens: 9525.8,
      p50_latency_ms: 10261.72,
    },
    {
      arm_name: "MCTS UCB1 Tree Search (R=4)",
      rollout_budget: 4,
      pass_rate: 1.0,
      mean_tokens: 3375.5,
      p50_latency_ms: 10793.58,
    },
  ],
  liveGeminiSingle3SeedPass: 0.7778,
  liveGeminiSingleSeed42Pass: 0.75,
  liveGeminiSingleSeed42Tokens: 7087.1,
  liveGeminiMultiSeed42Pass: 1.0,
  liveGeminiMultiSeed42Tokens: 11984.6,
  verifierArms: [
    {
      model_kind: "logreg",
      roc_auc: 0.9942,
      f1: 0.9412,
      brier_score: 0.0308,
      ece_5bin: 0.0737,
      top1_selection_pass_rate: 1.0,
      random_baseline_pass_rate: 0.5,
    },
    {
      model_kind: "gbdt",
      roc_auc: 0.9912,
      f1: 0.9474,
      brier_score: 0.0328,
      ece_5bin: 0.0391,
      top1_selection_pass_rate: 1.0,
      random_baseline_pass_rate: 0.5,
    },
  ],
  verifierAuc: 0.9942,
  verifierTop1: 1.0,
  verifierRandom: 0.5,
  memoryOffPass: 1.0,
  memoryOnPass: 1.0,
  memoryTokensDelta: 462.6,
  neuralBasePassAt4: 0.0,
  neuralBaseFormatRate: 0.0625,
  contrastiveTriples: 128,
  contrastiveLossInit: 1.457,
  contrastiveLossFinal: 0.9898,
  scifactBeforeNdcg: 0.5849,
  scifactAfterNdcg: 0.6121,
  scifactRandomNdcg: 0.6179,
  scifactBeforeMrr: 0.5499,
  scifactAfterMrr: 0.5779,
  bootstrapComparisons: [
    {
      label: "SciFact 5183x300: Hard-Neg vs Zero-Shot BGE",
      meanDelta: 0.0272,
      ciLow: 0.0136,
      ciHigh: 0.0414,
      pValue: 0.001,
      significant: true,
    },
    {
      label: "SciFact 5183x300: Random-Neg vs Zero-Shot BGE",
      meanDelta: 0.033,
      ciLow: 0.018,
      ciHigh: 0.0483,
      pValue: 0.001,
      significant: true,
    },
    {
      label: "SciFact 5183x300: BM25 Hard-Neg vs Random-Neg",
      meanDelta: -0.0058,
      ciLow: -0.0137,
      ciHigh: 0.0014,
      pValue: 0.1359,
      significant: false,
    },
    {
      label: "SciFact 5183x50: Gemini HyDE Dense vs BGE Dense",
      meanDelta: 0.073,
      ciLow: 0.0212,
      ciHigh: 0.1279,
      pValue: 0.01,
      significant: true,
    },
    {
      label: "SciFact 5183x50: Gemini HyDE+CE vs BGE+CE",
      meanDelta: 0.0012,
      ciLow: 0.0,
      ciHigh: 0.0033,
      pValue: 0.1219,
      significant: false,
    },
  ],
  llmHydeBgeDenseNdcg: 0.6408,
  llmHydeTemplateDenseNdcg: 0.6337,
  llmHydeGeminiDenseNdcg: 0.7138,
  llmHydeBgeCeNdcg: 0.7447,
  llmHydeGeminiCeNdcg: 0.7459,
  beirMulti: [
    {
      dataset: "scifact (full)",
      arm_name: "Zero-Shot BGE Dense",
      corpus_docs: 5183,
      num_queries: 300,
      recall_at_10: 0.7323,
      mrr_at_10: 0.5499,
      ndcg_at_10: 0.5849,
      p50_latency_ms: 85.13,
    },
    {
      dataset: "scifact (full)",
      arm_name: "Random-Neg InfoNCE (128 triples)",
      corpus_docs: 5183,
      num_queries: 300,
      recall_at_10: 0.7584,
      mrr_at_10: 0.5845,
      ndcg_at_10: 0.6179,
      p50_latency_ms: 92.1,
    },
    {
      dataset: "scifact (full)",
      arm_name: "BM25 Hard-Neg InfoNCE (128 triples)",
      corpus_docs: 5183,
      num_queries: 300,
      recall_at_10: 0.7557,
      mrr_at_10: 0.5779,
      ndcg_at_10: 0.6121,
      p50_latency_ms: 89.0,
    },
    {
      dataset: "nfcorpus (full)",
      arm_name: "Zero-Shot BGE Dense",
      corpus_docs: 3633,
      num_queries: 100,
      recall_at_10: 0.1835,
      mrr_at_10: 0.6125,
      ndcg_at_10: 0.3681,
      p50_latency_ms: 27.68,
    },
    {
      dataset: "nfcorpus (full)",
      arm_name: "Random-Neg InfoNCE Transfer",
      corpus_docs: 3633,
      num_queries: 100,
      recall_at_10: 0.1854,
      mrr_at_10: 0.6226,
      ndcg_at_10: 0.374,
      p50_latency_ms: 26.32,
    },
    {
      dataset: "nfcorpus (full)",
      arm_name: "BM25 Hard-Neg InfoNCE Transfer",
      corpus_docs: 3633,
      num_queries: 100,
      recall_at_10: 0.1836,
      mrr_at_10: 0.6295,
      ndcg_at_10: 0.3764,
      p50_latency_ms: 26.34,
    },
  ],
  judgeCal: [
    { backend: "lexical", accuracy: 0.8125, precision: 1.0, recall: 0.625, f1: 0.7692, cohen_kappa: 0.625 },
    { backend: "msmarco", accuracy: 0.9375, precision: 0.8889, recall: 1.0, f1: 0.9412, cohen_kappa: 0.875 },
    { backend: "nli_deberta (0.15-0.55 invariant)", accuracy: 0.75, precision: 1.0, recall: 0.5, f1: 0.6667, cohen_kappa: 0.5 },
  ],
  flywheelTrainCount: 8,
  flywheelHeldoutCount: 4,
  flywheelDpoRollouts: 24,
  flywheelBaseNll: 0.6991,
  flywheelSftNll: 0.4769,
  flywheelDpoNll: 0.4649,
  flywheelBasePpl: 2.01,
  flywheelSftPpl: 1.61,
  flywheelDpoPpl: 1.59,
  flywheelBaseJsonRate: 0.25,
  flywheelSftJsonRate: 0.5,
  flywheelDpoJsonRate: 0.0,
  flywheelSftFileMatch: 0.5,
  flywheelSftAstValid: 0.25,
  flywheelDpoMargin: 1.2593,
  flywheelDpoAcc: 1.0,
  grpoSftReward: 0.9,
  grpoSftJson: 1.0,
  grpoSftKl: 0.9169,
  grpoPureSparseReward: 0.0,
  grpoPureDenseReward: 0.1,
  grpoPureDenseKl: 0.0665,
  pretrainAlpha: -0.8255,
  pretrainR2: 0.8749,
  pretrainPoints: [
    { scale_name: "Tiny (76K)", params: 76368, compute_flops: 5583722688, val_loss: 0.5598, val_perplexity: 1.75 },
    { scale_name: "Small (243K)", params: 242640, compute_flops: 17740866240, val_loss: 0.1173, val_perplexity: 1.12 },
    { scale_name: "Medium (737K)", params: 736640, compute_flops: 53860170240, val_loss: 0.0869, val_perplexity: 1.09 },
  ],
  precisionPoints: [
    { precision: "FP32", bits_per_weight: 32, weight_mb: 513.13, memory_reduction_x: 1.0, heldout_perplexity: 208.8, decode_tokens_per_sec: 14.0 },
    { precision: "Dynamic-INT8", bits_per_weight: 8, weight_mb: 236.64, memory_reduction_x: 2.17, heldout_perplexity: 512.73, decode_tokens_per_sec: 9.23 },
    { precision: "4-bit-NF4", bits_per_weight: 4.5, weight_mb: 169.75, memory_reduction_x: 3.02, heldout_perplexity: 241.64, decode_tokens_per_sec: 3.0 },
  ],
  gqaKvReduction: 4.0,
  pagedSavingsX: 16.0,
  paddingEliminatedPct: 55.71,
  unifiedTps: 544.2,
};

function PretrainScalingSvg({ points, alpha, r2 }: { points: PretrainPoint[]; alpha: number; r2: number }) {
  const w = 440;
  const h = 190;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const logsC = points.map((p) => Math.log10(Math.max(1, p.compute_flops)));
  const minC = Math.min(...logsC) - 0.15;
  const maxC = Math.max(...logsC) + 0.15;
  const maxL = Math.max(...points.map((p) => p.val_loss), 0.65);

  const sx = (cLog: number) => padL + ((cLog - minC) / Math.max(1e-6, maxC - minC)) * (w - padL - padR);
  const sy = (loss: number) => padT + (1 - loss / maxL) * (h - padT - padB);
  const poly = points.map((p, idx) => `${sx(logsC[idx]).toFixed(1)},${sy(p.val_loss).toFixed(1)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="rgba(148,163,184,0.35)" />
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="rgba(148,163,184,0.35)" />
      <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={poly} />
      {points.map((p, idx) => {
        const cx = sx(logsC[idx]);
        const cy = sy(p.val_loss);
        return (
          <g key={p.scale_name}>
            <circle cx={cx} cy={cy} r={5} fill="#34d399" stroke="#050914" strokeWidth="1.5" />
            <text x={cx} y={cy - 10} fill="#f1f5f9" fontSize="10" textAnchor="middle">
              {p.scale_name}: {p.val_loss.toFixed(3)}
            </text>
            <text x={cx} y={h - padB + 14} fill="#94a3b8" fontSize="9.5" textAnchor="middle">
              {(p.compute_flops / 1e9).toFixed(1)}G FLOPs
            </text>
          </g>
        );
      })}
      <text x={w - padR} y={padT + 8} fill="#38bdf8" fontSize="10.5" textAnchor="end">
        alpha = {alpha.toFixed(3)} | R2 = {r2.toFixed(3)}
      </text>
    </svg>
  );
}

function BootstrapForestSvg({ items }: { items: BootstrapComparison[] }) {
  const w = 460;
  const rowH = 34;
  const h = 32 + items.length * rowH;
  const zeroX = 248;
  const scale = 1100;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <line x1={zeroX} y1={14} x2={zeroX} y2={h - 14} stroke="rgba(148,163,184,0.45)" strokeDasharray="3,3" />
      <text x={zeroX} y={11} fill="#94a3b8" fontSize="9.5" textAnchor="middle">
        Zero Effect (0.000)
      </text>
      {items.map((it, i) => {
        const y = 30 + i * rowH;
        const x1 = zeroX + it.ciLow * scale;
        const x2 = zeroX + it.ciHigh * scale;
        const xm = zeroX + it.meanDelta * scale;
        const col = it.significant ? "#34d399" : "#fbbf24";
        return (
          <g key={it.label}>
            <text x={4} y={y - 2} fill="#cbd5e1" fontSize="9.5">
              {it.label}
            </text>
            <text x={4} y={y + 10} fill={col} fontSize="9">
              {it.meanDelta >= 0 ? "+" : ""}
              {it.meanDelta.toFixed(4)} [{it.ciLow.toFixed(3)}, {it.ciHigh.toFixed(3)}] p={it.pValue.toFixed(4)}
            </text>
            <line x1={Math.min(w - 8, Math.max(210, x1))} y1={y + 4} x2={Math.min(w - 8, Math.max(210, x2))} y2={y + 4} stroke={col} strokeWidth="2.5" />
            <circle cx={Math.min(w - 8, Math.max(210, xm))} cy={y + 4} r={4} fill={col} />
          </g>
        );
      })}
    </svg>
  );
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asNum(val: unknown): number | undefined {
  return typeof val === "number" && Number.isFinite(val) ? val : undefined;
}

export function ResearchTab({ forgeUrl, ragUrl, loraUrl }: ResearchTabProps) {
  const [data, setData] = useState<ResearchSnapshot>(RECORDED_SNAPSHOT);
  const [loading, setLoading] = useState(false);

  const refreshFromBackends = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const fetchObj = (url: string) =>
        fetch(url, { signal })
          .then((r) => safeParseJsonObject(r))
          .catch(() => null);
      const [fRes, rRes, lRes] = await Promise.all([
        fetchObj(`${forgeUrl}/api/research/summary`),
        fetchObj(`${ragUrl}/api/research/summary`),
        fetchObj(`${loraUrl}/api/research/summary`),
      ]);
      if (signal?.aborted) return;
      const liveSources: string[] = [];
      if (fRes && Object.keys(fRes).length > 0) liveSources.push("forge-agent");
      if (rRes && Object.keys(rRes).length > 0) liveSources.push("rag-bench");
      if (lRes && Object.keys(lRes).length > 0) liveSources.push("lora-forge");
      if (liveSources.length === 0) {
        setData(RECORDED_SNAPSHOT);
        return;
      }
      setData((prev) => {
        const scaling = asObj(fRes?.scaling);
        const verifier = asObj(fRes?.verifier);
        const vAbl = asObj(fRes?.verifier_ablation);
        const logreg = asObj(vAbl?.logreg);
        const gbdt = asObj(vAbl?.gbdt);
        const ca = asObj(rRes?.contrastive_ablation);
        const zsSf = asObj(ca?.zero_shot_scifact);
        const hnSf = asObj(ca?.hard_neg_scifact);
        const rnSf = asObj(ca?.random_neg_scifact);
        const fd = asObj(lRes?.flywheel_dpo);
        const baseEval = asObj(fd?.base_eval);
        const sftEval = asObj(fd?.sft_eval);
        const dpoEval = asObj(fd?.dpo_eval);
        const grpo = asObj(lRes?.grpo_ablation);
        const grpoSft = asObj(grpo?.sft_assisted_grpo);
        const grpoSparse = asObj(grpo?.pure_rl_sparse);
        const grpoDense = asObj(grpo?.pure_rl_dense_shaped);
        const sl = asObj(lRes?.scaling_law);
        const pf = asObj(lRes?.precision_frontier);
        const us = asObj(lRes?.unified_serving);
        const nextBeirMulti =
          Array.isArray(rRes?.beir_multi) && rRes.beir_multi.length
            ? (rRes.beir_multi as BeirArm[])
            : prev.beirMulti;
        const mapBoot = (label: string, raw: unknown): BootstrapComparison | null => {
          const obj = asObj(raw);
          const meanDelta = asNum(obj?.mean_delta);
          const ciLow = asNum(obj?.ci_95_low);
          const ciHigh = asNum(obj?.ci_95_high);
          const pValue = asNum(obj?.p_value);
          if (
            meanDelta === undefined ||
            ciLow === undefined ||
            ciHigh === undefined ||
            pValue === undefined
          ) {
            return null;
          }
          return {
            label,
            meanDelta,
            ciLow,
            ciHigh,
            pValue,
            significant: Boolean(obj?.significant_p05),
          };
        };
        const liveBoots = [
          mapBoot("SciFact: Hard-Neg vs Zero-Shot BGE", ca?.hard_vs_zeroshot_scifact),
          mapBoot("SciFact: Random-Neg vs Zero-Shot BGE", ca?.random_vs_zeroshot_scifact),
          mapBoot("SciFact: BM25 Hard-Neg vs Random-Neg", ca?.hard_vs_random_scifact),
        ].filter((x): x is BootstrapComparison => x !== null);
        return {
          ...prev,
          sourceLabel: `Live Backend /api/research/summary (${liveSources.join(", ")}) — recorded fallback for omitted fields`,
          scalingCurve:
            Array.isArray(scaling?.architecture_curve) && scaling.architecture_curve.length
              ? (scaling.architecture_curve as ScalingPoint[])
              : prev.scalingCurve,
          verifierArms:
            logreg && gbdt ? ([logreg, gbdt] as unknown as VerifierArm[]) : prev.verifierArms,
          verifierAuc: asNum(verifier?.roc_auc) ?? prev.verifierAuc,
          verifierTop1: asNum(verifier?.top1_selection_pass_rate) ?? prev.verifierTop1,
          verifierRandom: asNum(verifier?.random_baseline_pass_rate) ?? prev.verifierRandom,
          scifactBeforeNdcg: asNum(zsSf?.ndcg_at_10) ?? prev.scifactBeforeNdcg,
          scifactAfterNdcg: asNum(hnSf?.ndcg_at_10) ?? prev.scifactAfterNdcg,
          scifactRandomNdcg: asNum(rnSf?.ndcg_at_10) ?? prev.scifactRandomNdcg,
          scifactBeforeMrr: asNum(zsSf?.mrr_at_10) ?? prev.scifactBeforeMrr,
          scifactAfterMrr: asNum(hnSf?.mrr_at_10) ?? prev.scifactAfterMrr,
          bootstrapComparisons: liveBoots.length
            ? [...liveBoots, ...prev.bootstrapComparisons.filter((b) => b.label.includes("HyDE"))]
            : prev.bootstrapComparisons,
          beirMulti: nextBeirMulti,
          judgeCal:
            Array.isArray(rRes?.judge_calibration) && rRes.judge_calibration.length
              ? (rRes.judge_calibration as JudgeCal[])
              : prev.judgeCal,
          flywheelTrainCount: asNum(fd?.train_tasks) ?? prev.flywheelTrainCount,
          flywheelHeldoutCount: asNum(fd?.heldout_tasks) ?? prev.flywheelHeldoutCount,
          flywheelDpoRollouts: asNum(fd?.dpo_execution_rollouts) ?? prev.flywheelDpoRollouts,
          flywheelBaseNll: asNum(baseEval?.mean_nll) ?? prev.flywheelBaseNll,
          flywheelSftNll: asNum(sftEval?.mean_nll) ?? prev.flywheelSftNll,
          flywheelDpoNll: asNum(dpoEval?.mean_nll) ?? prev.flywheelDpoNll,
          flywheelBasePpl: asNum(baseEval?.perplexity) ?? prev.flywheelBasePpl,
          flywheelSftPpl: asNum(sftEval?.perplexity) ?? prev.flywheelSftPpl,
          flywheelDpoPpl: asNum(dpoEval?.perplexity) ?? prev.flywheelDpoPpl,
          flywheelBaseJsonRate: asNum(baseEval?.json_valid_rate) ?? prev.flywheelBaseJsonRate,
          flywheelSftJsonRate: asNum(sftEval?.json_valid_rate) ?? prev.flywheelSftJsonRate,
          flywheelDpoJsonRate: asNum(dpoEval?.json_valid_rate) ?? prev.flywheelDpoJsonRate,
          flywheelSftFileMatch: asNum(sftEval?.file_match_rate) ?? prev.flywheelSftFileMatch,
          flywheelSftAstValid: asNum(sftEval?.ast_valid_rate) ?? prev.flywheelSftAstValid,
          flywheelDpoMargin: asNum(fd?.dpo_reward_margin) ?? prev.flywheelDpoMargin,
          flywheelDpoAcc: asNum(fd?.dpo_preference_acc) ?? prev.flywheelDpoAcc,
          grpoSftReward: asNum(grpoSft?.final_reward) ?? prev.grpoSftReward,
          grpoSftJson: asNum(grpoSft?.final_valid_json_rate) ?? prev.grpoSftJson,
          grpoSftKl: asNum(grpoSft?.mean_kl) ?? prev.grpoSftKl,
          grpoPureSparseReward: asNum(grpoSparse?.final_reward) ?? prev.grpoPureSparseReward,
          grpoPureDenseReward: asNum(grpoDense?.final_reward) ?? prev.grpoPureDenseReward,
          grpoPureDenseKl: asNum(grpoDense?.mean_kl) ?? prev.grpoPureDenseKl,
          pretrainAlpha: asNum(sl?.power_law_exponent_alpha) ?? prev.pretrainAlpha,
          pretrainR2: asNum(sl?.log_log_r2) ?? prev.pretrainR2,
          pretrainPoints:
            Array.isArray(sl?.points) && sl.points.length
              ? (sl.points as PretrainPoint[])
              : prev.pretrainPoints,
          precisionPoints:
            Array.isArray(pf?.points) && pf.points.length
              ? (pf.points as PrecisionPoint[])
              : prev.precisionPoints,
          gqaKvReduction: asNum(us?.kv_head_reduction_x) ?? prev.gqaKvReduction,
          pagedSavingsX: asNum(us?.paged_memory_savings_x) ?? prev.pagedSavingsX,
          unifiedTps: asNum(us?.continuous_tokens_per_sec) ?? prev.unifiedTps,
        };
      });
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [forgeUrl, ragUrl, loraUrl]);

  useEffect(() => {
    const controller = new AbortController();
    void refreshFromBackends(controller.signal);
    return () => controller.abort();
  }, [refreshFromBackends]);

  const multiVsSinglePp = (data.liveGeminiMultiSeed42Pass - data.liveGeminiSingleSeed42Pass) * 100;
  const scifactRow = data.beirMulti.find((row) => row.dataset.toLowerCase().includes("scifact"));
  const hardNegBoot = data.bootstrapComparisons.find((b) =>
    b.label.toLowerCase().includes("hard-neg vs zero-shot")
  );
  const hydeBoot = data.bootstrapComparisons.find((b) =>
    b.label.toLowerCase().includes("hyde dense vs bge dense")
  );
  const gbdtArm = data.verifierArms.find((v) => v.model_kind === "gbdt");
  const logregArm = data.verifierArms.find((v) => v.model_kind === "logreg");
  const eceRatio =
    gbdtArm && logregArm && gbdtArm.ece_5bin > 0
      ? logregArm.ece_5bin / gbdtArm.ece_5bin
      : null;
  const sortedPretrain = [...data.pretrainPoints].sort((a, b) => a.compute_flops - b.compute_flops);
  const lossChangePct =
    sortedPretrain.length >= 2 && sortedPretrain[0].val_loss > 0
      ? ((sortedPretrain[sortedPretrain.length - 1].val_loss - sortedPretrain[0].val_loss) /
          sortedPretrain[0].val_loss) *
        100
      : null;
  const nf4Arm = data.precisionPoints.find((p) => p.precision.toLowerCase().includes("nf4"));

  return (
    <div>
      <div className="status-bar" style={{ justifyContent: "space-between" }}>
        <span className={`pill ${data.sourceLabel.startsWith("Live Backend") ? "online" : ""}`}>
          {data.sourceLabel}
        </span>
        <button className="btn sec" style={{ marginTop: 0 }} onClick={() => void refreshFromBackends()} disabled={loading}>
          {loading ? "Syncing Backends..." : "Sync Live Research Telemetry"}
        </button>
      </div>

      <div className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">Live Gemini Multi-Agent Lift</div>
          <div className="kpi-value">{(data.liveGeminiMultiSeed42Pass * 100).toFixed(0)}% pass@1</div>
          <div className="kpi-sub">
            {multiVsSinglePp >= 0 ? "+" : ""}
            {multiVsSinglePp.toFixed(1)}pp vs Single Seed 42 ({(data.liveGeminiSingleSeed42Pass * 100).toFixed(1)}%) |{" "}
            {(data.liveGeminiSingle3SeedPass * 100).toFixed(1)}% 3-seed mean
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Contrastive BGE nDCG@10</div>
          <div className="kpi-value">{data.scifactAfterNdcg.toFixed(4)}</div>
          <div className="kpi-sub">
            SciFact {scifactRow ? `${scifactRow.corpus_docs}x${scifactRow.num_queries}` : "—"} (p=
            {hardNegBoot ? hardNegBoot.pValue.toFixed(3) : "—"}) | Gemini HyDE {data.llmHydeGeminiDenseNdcg.toFixed(4)} (p=
            {hydeBoot ? hydeBoot.pValue.toFixed(3) : "—"})
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Zero-Exec Verifier Calibration</div>
          <div className="kpi-value">
            {gbdtArm ? `${gbdtArm.ece_5bin.toFixed(4)} ECE` : `${data.verifierAuc.toFixed(4)} AUC`}
          </div>
          <div className="kpi-sub">
            {gbdtArm
              ? `GBDT AUC ${gbdtArm.roc_auc.toFixed(4)} / F1 ${gbdtArm.f1.toFixed(4)}${
                  logregArm && eceRatio !== null
                    ? ` (${eceRatio.toFixed(2)}x ${eceRatio >= 1 ? "tighter" : "vs"} ECE vs LogReg ${logregArm.ece_5bin.toFixed(4)})`
                    : ""
                }`
              : `Top-1 ${(data.verifierTop1 * 100).toFixed(0)}% vs ${(data.verifierRandom * 100).toFixed(0)}% random`}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pretraining Scaling + NF4</div>
          <div className="kpi-value">alpha = {data.pretrainAlpha.toFixed(2)}</div>
          <div className="kpi-sub">
            R2={data.pretrainR2.toFixed(3)}
            {lossChangePct !== null ? ` (${lossChangePct.toFixed(1)}% loss)` : ""}
            {nf4Arm ? ` | NF4 ${nf4Arm.memory_reduction_x.toFixed(2)}x RAM cut` : ""}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Closed-Loop Data Flywheel (Diff-Hunk SFT &rarr; Execution-DPO)</h3>
          <p style={{ color: "var(--muted)", fontSize: 12, marginTop: 0 }}>
            Compact <code>search/replace</code> patch format on {data.flywheelTrainCount} train / {data.flywheelHeldoutCount}{" "}
            unseen tasks (recorded split <code>task_09</code>&ndash;<code>task_12</code>). Stage-2 DPO collected{" "}
            {data.flywheelDpoRollouts} on-policy pytest rollouts (<code>acc={data.flywheelDpoAcc.toFixed(2)}</code>,{" "}
            <code>margin=+{data.flywheelDpoMargin.toFixed(2)}</code>).
          </p>
          <table>
            <thead>
              <tr>
                <th>Metric (Unseen Split)</th>
                <th>Base</th>
                <th>Stage-1 Diff-Hunk SFT</th>
                <th>Stage-2 Execution-DPO</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Mean Held-Out NLL</td>
                <td>{data.flywheelBaseNll.toFixed(4)}</td>
                <td>{data.flywheelSftNll.toFixed(4)}</td>
                <td style={{ color: "var(--ok)" }}>{data.flywheelDpoNll.toFixed(4)}</td>
              </tr>
              <tr>
                <td>Perplexity</td>
                <td>{data.flywheelBasePpl.toFixed(2)}</td>
                <td>{data.flywheelSftPpl.toFixed(2)}</td>
                <td style={{ color: "var(--ok)" }}>{data.flywheelDpoPpl.toFixed(2)}</td>
              </tr>
              <tr>
                <td>Valid Diff-Hunk JSON</td>
                <td>{(data.flywheelBaseJsonRate * 100).toFixed(1)}%</td>
                <td style={{ color: "var(--ok)" }}>{(data.flywheelSftJsonRate * 100).toFixed(1)}%</td>
                <td style={{ color: data.flywheelDpoJsonRate > 0 ? "var(--ok)" : "var(--err)" }}>
                  {(data.flywheelDpoJsonRate * 100).toFixed(1)}%
                  {data.flywheelDpoJsonRate === 0 ? " (DPO displacement)" : ""}
                </td>
              </tr>
              <tr>
                <td>File Match / AST Valid</td>
                <td>0.0% / 0.0%</td>
                <td style={{ color: "var(--ok)" }}>
                  {(data.flywheelSftFileMatch * 100).toFixed(0)}% / {(data.flywheelSftAstValid * 100).toFixed(0)}%
                </td>
                <td style={{ color: "var(--warn)" }}>Needs SFT-NLL anchor</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>1,000-Resample Paired Bootstrap CIs (<code>nDCG@10</code> Deltas)</h3>
          <BootstrapForestSvg items={data.bootstrapComparisons} />
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Pretraining Compute Scaling Law L(C) = A &middot; C^&alpha;</h3>
          <PretrainScalingSvg
            points={data.pretrainPoints}
            alpha={data.pretrainAlpha}
            r2={data.pretrainR2}
          />
          <table>
            <thead>
              <tr>
                <th>Scale</th>
                <th>Params</th>
                <th>FLOPs</th>
                <th>Val Loss (PPL)</th>
              </tr>
            </thead>
            <tbody>
              {data.pretrainPoints.map((pt) => (
                <tr key={pt.scale_name}>
                  <td>{pt.scale_name}</td>
                  <td>{pt.params.toLocaleString()}</td>
                  <td>{(pt.compute_flops / 1e9).toFixed(2)}G</td>
                  <td>
                    {pt.val_loss.toFixed(4)} ({pt.val_perplexity.toFixed(2)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>SmolLM2-135M Precision Frontier &amp; GRPO Reward Shaping</h3>
          <table>
            <thead>
              <tr>
                <th>Precision / RL Arm</th>
                <th>Footprint / Signal</th>
                <th>Held-out PPL / KL</th>
                <th>Speed / JSON</th>
              </tr>
            </thead>
            <tbody>
              {data.precisionPoints.map((p) => (
                <tr key={p.precision}>
                  <td><code>{p.precision}</code></td>
                  <td>
                    {p.weight_mb.toFixed(1)} MB ({p.memory_reduction_x}x)
                  </td>
                  <td style={{ color: p.heldout_perplexity > 350 ? "var(--err)" : "var(--ok)" }}>
                    {p.heldout_perplexity.toFixed(2)} PPL
                  </td>
                  <td>{p.decode_tokens_per_sec.toFixed(2)} tok/s</td>
                </tr>
              ))}
              <tr>
                <td><code>GRPO Sparse Pure-RL</code></td>
                <td>Reward 0.00 &rarr; {data.grpoPureSparseReward.toFixed(2)}</td>
                <td>KL = 0.0000</td>
                <td>0% JSON (collapse)</td>
              </tr>
              <tr>
                <td><code>GRPO Dense-Shaped Pure-RL</code></td>
                <td>Reward 0.00 &rarr; {data.grpoPureDenseReward.toFixed(2)}</td>
                <td>KL = {data.grpoPureDenseKl.toFixed(4)}</td>
                <td>Prefix gain, 0% JSON</td>
              </tr>
              <tr>
                <td><code>GRPO SFT-Assisted</code></td>
                <td style={{ color: "var(--ok)" }}>Reward 0.00 &rarr; {data.grpoSftReward.toFixed(2)}</td>
                <td>KL = {data.grpoSftKl.toFixed(4)}</td>
                <td>{(data.grpoSftJson * 100).toFixed(0)}% valid JSON</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Agent Scaling &amp; Verifier Calibration (<code>subtle_logic_mutant</code> Heldout)</h3>
          {data.scalingCurve.map((pt) => (
            <div key={pt.arm_name} style={{ marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                <strong>{pt.arm_name}</strong>
                <span>
                  {(pt.pass_rate * 100).toFixed(1)}% | {pt.mean_tokens.toFixed(0)} tok | p50 {pt.p50_latency_ms}ms
                </span>
              </div>
              <div className="meter-track">
                <div className="wf-bar" style={{ width: `${Math.round(pt.pass_rate * 100)}%` }} />
              </div>
            </div>
          ))}
          <table style={{ marginTop: 12 }}>
            <thead>
              <tr>
                <th>Verifier</th>
                <th>ROC-AUC</th>
                <th>F1</th>
                <th>Brier</th>
                <th>5-Bin ECE</th>
              </tr>
            </thead>
            <tbody>
              {data.verifierArms.map((va) => (
                <tr key={va.model_kind}>
                  <td><code>{va.model_kind}</code></td>
                  <td>{va.roc_auc.toFixed(4)}</td>
                  <td>{va.f1.toFixed(4)}</td>
                  <td>{va.brier_score.toFixed(4)}</td>
                  <td style={{ color: va.ece_5bin < 0.05 ? "var(--ok)" : "var(--warn)" }}>
                    {va.ece_5bin.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>Live Gemini HyDE Study (5,183 Docs &times; 50 SciFact Queries)</h3>
          <table>
            <thead>
              <tr>
                <th>Retrieval Arm</th>
                <th>nDCG@10</th>
                <th>Empirical Finding</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>BGE Zero-Shot Dense</td>
                <td>{data.llmHydeBgeDenseNdcg.toFixed(4)}</td>
                <td>Baseline bi-encoder</td>
              </tr>
              <tr>
                <td>Template HyDE Dense</td>
                <td style={{ color: "var(--warn)" }}>{data.llmHydeTemplateDenseNdcg.toFixed(4)}</td>
                <td>Degrades slightly vs query-only</td>
              </tr>
              <tr>
                <td>Live Gemini HyDE Dense</td>
                <td style={{ color: "var(--ok)" }}>{data.llmHydeGeminiDenseNdcg.toFixed(4)}</td>
                <td>+0.0730 (p=0.010) over BGE Dense</td>
              </tr>
              <tr>
                <td>BGE + MS-MARCO CrossEncoder</td>
                <td>{data.llmHydeBgeCeNdcg.toFixed(4)}</td>
                <td>Hybrid RRF + rerank baseline</td>
              </tr>
              <tr>
                <td>Live Gemini HyDE + MS-MARCO</td>
                <td>{data.llmHydeGeminiCeNdcg.toFixed(4)}</td>
                <td>+0.0012 (p=0.122, n.s. after RRF)</td>
              </tr>
            </tbody>
          </table>
          <h3 style={{ marginTop: 16 }}>NLI &amp; Judge Calibration (N=16)</h3>
          <table>
            <thead>
              <tr>
                <th>Backend</th>
                <th>Acc</th>
                <th>F1</th>
                <th>Kappa</th>
              </tr>
            </thead>
            <tbody>
              {data.judgeCal.map((jc) => (
                <tr key={jc.backend}>
                  <td><code>{jc.backend}</code></td>
                  <td>{(jc.accuracy * 100).toFixed(1)}%</td>
                  <td>{jc.f1.toFixed(4)}</td>
                  <td>{jc.cohen_kappa.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Full-Corpus BEIR Controlled Contrastive Ablation (SciFact 5,183 &times; 300 &amp; NFCorpus 3,633 &times; 100)</h3>
        <table>
          <thead>
            <tr>
              <th>Dataset</th>
              <th>Retrieval Arm</th>
              <th>Docs / Queries</th>
              <th>Recall@10</th>
              <th>MRR@10</th>
              <th>nDCG@10</th>
              <th>p50 (ms)</th>
            </tr>
          </thead>
          <tbody>
            {data.beirMulti.map((row) => (
              <tr key={`${row.dataset}_${row.arm_name}`}>
                <td><code>{row.dataset}</code></td>
                <td>{row.arm_name}</td>
                <td>
                  {row.corpus_docs} / {row.num_queries}
                </td>
                <td>{row.recall_at_10.toFixed(4)}</td>
                <td>{row.mrr_at_10.toFixed(4)}</td>
                <td style={{ fontWeight: 700, color: row.arm_name.includes("InfoNCE") ? "var(--ok)" : undefined }}>
                  {row.ndcg_at_10.toFixed(4)}
                </td>
                <td>{row.p50_latency_ms.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
