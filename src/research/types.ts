export interface ResearchTabProps {
  forgeUrl: string;
  ragUrl: string;
  loraUrl: string;
}

export interface ScalingPoint {
  arm_name: string;
  rollout_budget: number;
  pass_rate: number;
  mean_tokens: number;
  p50_latency_ms: number;
}

export interface BeirArm {
  dataset: string;
  arm_name: string;
  corpus_docs: number;
  num_queries: number;
  recall_at_10: number;
  mrr_at_10: number;
  ndcg_at_10: number;
  p50_latency_ms: number;
}

export interface JudgeCal {
  backend: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  cohen_kappa: number;
}

export interface VerifierArm {
  model_kind: string;
  roc_auc: number;
  f1: number;
  brier_score: number;
  ece_5bin: number;
  top1_selection_pass_rate: number;
  random_baseline_pass_rate: number;
}

export interface PretrainPoint {
  scale_name: string;
  params: number;
  compute_flops: number;
  val_loss: number;
  val_perplexity: number;
}

export interface PrecisionPoint {
  precision: string;
  bits_per_weight: number;
  weight_mb: number;
  memory_reduction_x: number;
  heldout_perplexity: number;
  decode_tokens_per_sec: number;
}

export interface BootstrapComparison {
  label: string;
  meanDelta: number;
  ciLow: number;
  ciHigh: number;
  pValue: number;
  significant: boolean;
}

export interface ResearchSnapshot {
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
