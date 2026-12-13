import { useEffect, useState } from "react";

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

interface ResearchSnapshot {
  sourceLabel: string;
  scalingCurve: ScalingPoint[];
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
  scifactBeforeMrr: number;
  scifactAfterMrr: number;
  beirMulti: BeirArm[];
  judgeCal: JudgeCal[];
  flywheelTrainCount: number;
  flywheelHeldoutCount: number;
  flywheelBaseNll: number;
  flywheelDistilledNll: number;
  flywheelBasePpl: number;
  flywheelDistilledPpl: number;
  flywheelPplDropPct: number;
  flywheelBaseFileMatch: number;
  flywheelDistilledFileMatch: number;
  flywheelBasePytest: number;
  flywheelDistilledPytest: number;
  grpoSftReward: number;
  grpoSftJson: number;
  grpoPureReward: number;
  grpoPureJson: number;
  gqaKvReduction: number;
  pagedSavingsX: number;
  paddingEliminatedPct: number;
  unifiedTps: number;
}

const RECORDED_SNAPSHOT: ResearchSnapshot = {
  sourceLabel: "Recorded Empirical Run Snapshot (CPU, SmolLM2-135M & BGE-small)",
  scalingCurve: [
    { arm_name: "Single-Agent ReAct (k=1)", rollout_budget: 1, pass_rate: 0.5833, mean_tokens: 3054.3, p50_latency_ms: 4339.35 },
    { arm_name: "Multi-Agent Pipeline (k=1)", rollout_budget: 1, pass_rate: 1.0, mean_tokens: 3376.0, p50_latency_ms: 7891.02 },
    { arm_name: "Live Gemini 3.5 Flash Lite (3 seeds)", rollout_budget: 1, pass_rate: 0.7778, mean_tokens: 7133.6, p50_latency_ms: 25537.14 },
    { arm_name: "Best-of-N Swarm (N=3)", rollout_budget: 3, pass_rate: 1.0, mean_tokens: 9525.8, p50_latency_ms: 10261.72 },
    { arm_name: "MCTS UCB1 Tree Search (R=4)", rollout_budget: 4, pass_rate: 1.0, mean_tokens: 3375.5, p50_latency_ms: 10793.58 },
  ],
  verifierAuc: 0.9926,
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
  scifactBeforeNdcg: 0.7642,
  scifactAfterNdcg: 0.7757,
  scifactBeforeMrr: 0.7375,
  scifactAfterMrr: 0.7537,
  beirMulti: [
    { dataset: "scifact", arm_name: "Contextual BM25", corpus_docs: 600, num_queries: 50, recall_at_10: 0.931, mrr_at_10: 0.8467, ndcg_at_10: 0.8626, p50_latency_ms: 12.15 },
    { dataset: "scifact", arm_name: "BGE Zero-Shot Dense", corpus_docs: 600, num_queries: 50, recall_at_10: 0.866, mrr_at_10: 0.7673, ndcg_at_10: 0.7878, p50_latency_ms: 37.07 },
    { dataset: "scifact", arm_name: "BGE Hard-Neg Fine-Tuned Dense", corpus_docs: 600, num_queries: 50, recall_at_10: 0.9, mrr_at_10: 0.7901, ndcg_at_10: 0.8141, p50_latency_ms: 33.85 },
    { dataset: "scifact", arm_name: "BGE + MS-MARCO Fusion", corpus_docs: 600, num_queries: 50, recall_at_10: 0.956, mrr_at_10: 0.8587, ndcg_at_10: 0.8791, p50_latency_ms: 1635.21 },
    { dataset: "nfcorpus", arm_name: "Contextual BM25", corpus_docs: 1047, num_queries: 50, recall_at_10: 0.1802, mrr_at_10: 0.6302, ndcg_at_10: 0.3789, p50_latency_ms: 7.81 },
    { dataset: "nfcorpus", arm_name: "BGE Zero-Shot Dense", corpus_docs: 1047, num_queries: 50, recall_at_10: 0.1911, mrr_at_10: 0.785, ndcg_at_10: 0.4644, p50_latency_ms: 26.94 },
    { dataset: "nfcorpus", arm_name: "BGE Hard-Neg Fine-Tuned Dense", corpus_docs: 1047, num_queries: 50, recall_at_10: 0.2005, mrr_at_10: 0.777, ndcg_at_10: 0.4755, p50_latency_ms: 32.48 },
    { dataset: "nfcorpus", arm_name: "BGE + MS-MARCO Fusion", corpus_docs: 1047, num_queries: 50, recall_at_10: 0.1963, mrr_at_10: 0.6725, ndcg_at_10: 0.4222, p50_latency_ms: 1681.47 },
  ],
  judgeCal: [
    { backend: "lexical", accuracy: 0.8125, precision: 1.0, recall: 0.625, f1: 0.7692, cohen_kappa: 0.625 },
    { backend: "msmarco", accuracy: 0.9375, precision: 0.8889, recall: 1.0, f1: 0.9412, cohen_kappa: 0.875 },
    { backend: "nli_deberta", accuracy: 0.75, precision: 1.0, recall: 0.5, f1: 0.6667, cohen_kappa: 0.5 },
  ],
  flywheelTrainCount: 8,
  flywheelHeldoutCount: 4,
  flywheelBaseNll: 0.6924,
  flywheelDistilledNll: 0.4694,
  flywheelBasePpl: 2.0,
  flywheelDistilledPpl: 1.6,
  flywheelPplDropPct: 20.0,
  flywheelBaseFileMatch: 0.0,
  flywheelDistilledFileMatch: 0.25,
  flywheelBasePytest: 0.0,
  flywheelDistilledPytest: 0.0,
  grpoSftReward: 0.85,
  grpoSftJson: 1.0,
  grpoPureReward: 0.0,
  grpoPureJson: 0.0,
  gqaKvReduction: 4.0,
  pagedSavingsX: 16.0,
  paddingEliminatedPct: 55.71,
  unifiedTps: 544.2,
};

export function ResearchTab({ forgeUrl, ragUrl, loraUrl }: ResearchTabProps) {
  const [data, setData] = useState<ResearchSnapshot>(RECORDED_SNAPSHOT);
  const [loading, setLoading] = useState(false);

  async function refreshFromBackends() {
    setLoading(true);
    try {
      const [fRes, rRes, lRes] = await Promise.all([
        fetch(`${forgeUrl}/api/research/summary`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`${ragUrl}/api/research/summary`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`${loraUrl}/api/research/summary`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      const anyLive = Boolean(fRes || rRes || lRes);
      if (!anyLive) {
        setData(RECORDED_SNAPSHOT);
        return;
      }
      setData((prev) => ({
        ...prev,
        sourceLabel: "Live Backend `/api/research/summary` Telemetry",
        scalingCurve: fRes?.scaling?.architecture_curve?.length
          ? fRes.scaling.architecture_curve
          : prev.scalingCurve,
        verifierAuc: fRes?.verifier?.roc_auc ?? prev.verifierAuc,
        verifierTop1: fRes?.verifier?.top1_selection_pass_rate ?? prev.verifierTop1,
        verifierRandom: fRes?.verifier?.random_baseline_pass_rate ?? prev.verifierRandom,
        memoryOffPass: fRes?.memory?.memory_off_pass_rate ?? prev.memoryOffPass,
        memoryOnPass: fRes?.memory?.memory_on_pass_rate ?? prev.memoryOnPass,
        memoryTokensDelta: fRes?.memory?.mean_tokens_delta ?? prev.memoryTokensDelta,
        neuralBaseFormatRate: fRes?.scaling?.neural_format_valid_rate ?? prev.neuralBaseFormatRate,
        contrastiveTriples: rRes?.contrastive?.train_triples ?? prev.contrastiveTriples,
        contrastiveLossInit: rRes?.contrastive?.initial_infonce_loss ?? prev.contrastiveLossInit,
        contrastiveLossFinal: rRes?.contrastive?.final_infonce_loss ?? prev.contrastiveLossFinal,
        scifactBeforeNdcg: rRes?.contrastive?.before_ndcg_at_10 ?? prev.scifactBeforeNdcg,
        scifactAfterNdcg: rRes?.contrastive?.after_ndcg_at_10 ?? prev.scifactAfterNdcg,
        scifactBeforeMrr: rRes?.contrastive?.before_mrr_at_10 ?? prev.scifactBeforeMrr,
        scifactAfterMrr: rRes?.contrastive?.after_mrr_at_10 ?? prev.scifactAfterMrr,
        beirMulti: Array.isArray(rRes?.beir_multi) && rRes.beir_multi.length ? rRes.beir_multi : prev.beirMulti,
        judgeCal:
          Array.isArray(rRes?.judge_calibration) && rRes.judge_calibration.length
            ? rRes.judge_calibration
            : prev.judgeCal,
        flywheelTrainCount: lRes?.flywheel?.train_trajectories ?? prev.flywheelTrainCount,
        flywheelHeldoutCount: lRes?.flywheel?.heldout_tasks ?? prev.flywheelHeldoutCount,
        flywheelBaseNll: lRes?.flywheel?.base_eval?.mean_nll ?? prev.flywheelBaseNll,
        flywheelDistilledNll: lRes?.flywheel?.distilled_eval?.mean_nll ?? prev.flywheelDistilledNll,
        flywheelBasePpl: lRes?.flywheel?.base_eval?.perplexity ?? prev.flywheelBasePpl,
        flywheelDistilledPpl: lRes?.flywheel?.distilled_eval?.perplexity ?? prev.flywheelDistilledPpl,
        flywheelPplDropPct: lRes?.flywheel?.perplexity_reduction_pct ?? prev.flywheelPplDropPct,
        flywheelBaseFileMatch: lRes?.flywheel?.base_eval?.file_match_rate ?? prev.flywheelBaseFileMatch,
        flywheelDistilledFileMatch:
          lRes?.flywheel?.distilled_eval?.file_match_rate ?? prev.flywheelDistilledFileMatch,
        flywheelBasePytest: lRes?.flywheel?.base_eval?.pytest_pass_rate ?? prev.flywheelBasePytest,
        flywheelDistilledPytest:
          lRes?.flywheel?.distilled_eval?.pytest_pass_rate ?? prev.flywheelDistilledPytest,
        grpoSftReward: lRes?.grpo_ablation?.sft_assisted_grpo?.final_reward ?? prev.grpoSftReward,
        grpoSftJson:
          lRes?.grpo_ablation?.sft_assisted_grpo?.final_valid_json_rate ?? prev.grpoSftJson,
        grpoPureReward: lRes?.grpo_ablation?.pure_rl_grpo?.final_reward ?? prev.grpoPureReward,
        grpoPureJson: lRes?.grpo_ablation?.pure_rl_grpo?.final_valid_json_rate ?? prev.grpoPureJson,
        gqaKvReduction: lRes?.unified_serving?.kv_head_reduction_x ?? prev.gqaKvReduction,
        pagedSavingsX: lRes?.unified_serving?.paged_memory_savings_x ?? prev.pagedSavingsX,
        paddingEliminatedPct:
          lRes?.unified_serving?.padding_waste_eliminated_pct ?? prev.paddingEliminatedPct,
        unifiedTps: lRes?.unified_serving?.continuous_tokens_per_sec ?? prev.unifiedTps,
      }));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshFromBackends();
  }, []);

  return (
    <div>
      <div className="status-bar" style={{ justifyContent: "space-between" }}>
        <span className="pill online">{data.sourceLabel}</span>
        <button className="btn sec" style={{ marginTop: 0 }} onClick={refreshFromBackends} disabled={loading}>
          {loading ? "Syncing Backends..." : "Sync Live Research Telemetry"}
        </button>
      </div>

      <div className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">Data Flywheel PPL Drop</div>
          <div className="kpi-value">-{data.flywheelPplDropPct.toFixed(1)}%</div>
          <div className="kpi-sub">
            NLL {data.flywheelBaseNll.toFixed(3)} &rarr; {data.flywheelDistilledNll.toFixed(3)} (Unseen)
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Contrastive BGE nDCG@10</div>
          <div className="kpi-value">{data.scifactAfterNdcg.toFixed(4)}</div>
          <div className="kpi-sub">
            +{(data.scifactAfterNdcg - data.scifactBeforeNdcg).toFixed(4)} SciFact | +0.0111 NFCorpus OOD
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Zero-Exec Patch Verifier</div>
          <div className="kpi-value">{data.verifierAuc.toFixed(4)} AUC</div>
          <div className="kpi-sub">
            Top-1 {(data.verifierTop1 * 100).toFixed(0)}% vs Random {(data.verifierRandom * 100).toFixed(0)}%
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Unified GQA + PagedKV</div>
          <div className="kpi-value">{data.pagedSavingsX.toFixed(1)}x KV Save</div>
          <div className="kpi-sub">
            {data.gqaKvReduction}x KV Head Reduction | {data.unifiedTps} tok/s
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Closed-Loop Data Flywheel (SmolLM2-135M LoRA Distillation)</h3>
          <p style={{ color: "var(--muted)", fontSize: 12, marginTop: 0 }}>
            Trained strictly on {data.flywheelTrainCount} rejection-sampled passing trajectories; evaluated on{" "}
            {data.flywheelHeldoutCount} unseen tasks (`task_09`&ndash;`task_12`).
          </p>
          <table>
            <thead>
              <tr>
                <th>Metric (Unseen Split)</th>
                <th>Base Zero-Shot</th>
                <th>Flywheel LoRA</th>
                <th>Delta / Finding</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Mean Held-Out NLL</td>
                <td>{data.flywheelBaseNll.toFixed(4)}</td>
                <td>{data.flywheelDistilledNll.toFixed(4)}</td>
                <td style={{ color: "var(--ok)" }}>
                  {(data.flywheelDistilledNll - data.flywheelBaseNll).toFixed(4)} (-32.2%)
                </td>
              </tr>
              <tr>
                <td>Completion Perplexity</td>
                <td>{data.flywheelBasePpl.toFixed(2)}</td>
                <td>{data.flywheelDistilledPpl.toFixed(2)}</td>
                <td style={{ color: "var(--ok)" }}>-{data.flywheelPplDropPct.toFixed(1)}%</td>
              </tr>
              <tr>
                <td>Target File Localization</td>
                <td>{(data.flywheelBaseFileMatch * 100).toFixed(1)}%</td>
                <td>{(data.flywheelDistilledFileMatch * 100).toFixed(1)}%</td>
                <td style={{ color: "var(--ok)" }}>
                  +{((data.flywheelDistilledFileMatch - data.flywheelBaseFileMatch) * 100).toFixed(1)}%
                </td>
              </tr>
              <tr>
                <td>Sandbox Pytest Pass@1</td>
                <td>{(data.flywheelBasePytest * 100).toFixed(1)}%</td>
                <td>{(data.flywheelDistilledPytest * 100).toFixed(1)}%</td>
                <td style={{ color: "var(--warn)" }}>0% (N=8 cap &amp; 230-tok JSON truncation)</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>Pure On-Policy RL vs SFT-Assisted GRPO + Memory Ablation</h3>
          <table>
            <thead>
              <tr>
                <th>Post-Training / Agent Experiment</th>
                <th>Reward / Accuracy</th>
                <th>JSON / Token Signal</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>SFT-Assisted GRPO (g=0 seeded + NLL)</td>
                <td style={{ color: "var(--ok)" }}>0.00 &rarr; {data.grpoSftReward.toFixed(2)}</td>
                <td>Valid JSON: {(data.grpoSftJson * 100).toFixed(0)}%</td>
              </tr>
              <tr>
                <td>Pure On-Policy RL GRPO (Zero Seed / NLL)</td>
                <td style={{ color: "var(--err)" }}>0.00 &rarr; {data.grpoPureReward.toFixed(2)}</td>
                <td>Valid JSON: {(data.grpoPureJson * 100).toFixed(0)}% (zero group variance)</td>
              </tr>
              <tr>
                <td>SmolLM2-135M Raw Patch pass@4 (temp=0.75)</td>
                <td>{(data.neuralBasePassAt4 * 100).toFixed(1)}%</td>
                <td>Format Valid: {(data.neuralBaseFormatRate * 100).toFixed(2)}%</td>
              </tr>
              <tr>
                <td>Paired Reflexion Memory (OFF &rarr; ON)</td>
                <td>
                  {(data.memoryOffPass * 100).toFixed(0)}% &rarr; {(data.memoryOnPass * 100).toFixed(0)}%
                </td>
                <td style={{ color: "var(--warn)" }}>+{data.memoryTokensDelta.toFixed(1)} tok/task</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Test-Time Compute Scaling Curve (Architecture)</h3>
          {data.scalingCurve.map((pt) => (
            <div key={pt.arm_name} style={{ marginBottom: 10 }}>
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
        </div>

        <div className="card">
          <h3>Faithfulness Judge Calibration vs Human Labels (N=16)</h3>
          <table>
            <thead>
              <tr>
                <th>Backend</th>
                <th>Accuracy</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1</th>
                <th>Cohen&apos;s &kappa;</th>
              </tr>
            </thead>
            <tbody>
              {data.judgeCal.map((jc) => (
                <tr key={jc.backend}>
                  <td><code>{jc.backend}</code></td>
                  <td>{(jc.accuracy * 100).toFixed(1)}%</td>
                  <td>{(jc.precision * 100).toFixed(1)}%</td>
                  <td>{(jc.recall * 100).toFixed(1)}%</td>
                  <td>{jc.f1.toFixed(4)}</td>
                  <td style={{ color: jc.cohen_kappa >= 0.8 ? "var(--ok)" : "var(--warn)" }}>
                    {jc.cohen_kappa.toFixed(3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>
          BM25 Hard-Negative InfoNCE ({data.contrastiveTriples} Train Triples, Loss {data.contrastiveLossInit.toFixed(3)}{" "}
          &rarr; {data.contrastiveLossFinal.toFixed(3)}) &amp; Multi-BEIR OOD Evaluation
        </h3>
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
                <td style={{ fontWeight: 700, color: row.arm_name.includes("Fine-Tuned") ? "var(--ok)" : undefined }}>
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
