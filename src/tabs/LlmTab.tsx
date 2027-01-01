import type { HealthState, InternalsBench, LoraArm } from "../types";

export interface LlmTabProps {
  health: HealthState;
  loraPrompt: string;
  setLoraPrompt: (v: string) => void;
  useKvCache: boolean;
  setUseKvCache: (v: boolean) => void;
  useOpenAiCompat: boolean;
  setUseOpenAiCompat: (v: boolean) => void;
  loraLoading: boolean;
  internalsLoading: boolean;
  loraOutput: string;
  loraArms: LoraArm[];
  internalsBench: InternalsBench | null;
  generateLora: () => Promise<void>;
  runInternalsBench: () => Promise<void>;
}

export function LlmTab({
  health,
  loraPrompt,
  setLoraPrompt,
  useKvCache,
  setUseKvCache,
  useOpenAiCompat,
  setUseOpenAiCompat,
  loraLoading,
  internalsLoading,
  loraOutput,
  loraArms,
  internalsBench,
  generateLora,
  runInternalsBench,
}: LlmTabProps) {
  return (
    <div>
      <div className="grid-2">
        <div className="card">
          <h3>LoRA-Merged NanoLLM Inference Playground</h3>
          <label>Prompt</label>
          <input value={loraPrompt} onChange={(e) => setLoraPrompt(e.target.value)} />
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12 }}>
            <input
              type="checkbox"
              style={{ width: "auto" }}
              checked={useKvCache}
              onChange={(e) => setUseKvCache(e.target.checked)}
            />
            Incremental KV-Cache Enabled
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
            <input
              type="checkbox"
              style={{ width: "auto" }}
              checked={useOpenAiCompat}
              onChange={(e) => setUseOpenAiCompat(e.target.checked)}
            />
            Use OpenAI /v1/chat/completions (SSE)
          </label>
          <button className="btn" onClick={generateLora} disabled={!health.lora || loraLoading}>
            {loraLoading ? "Generating..." : "Generate Tokens"}
          </button>
          <button className="btn sec" onClick={runInternalsBench} disabled={!health.lora || internalsLoading}>
            {internalsLoading ? "Benchmarking..." : "Benchmark FlashAttn & Batching"}
          </button>
          <pre style={{ marginTop: 12 }}>{loraOutput || "(output appears here)"}</pre>
        </div>
        <div className="card">
          <h3>LoRA, Forgetting &amp; INT8 Ablation Matrix</h3>
          {loraArms.map((a) => (
            <div key={a.arm_name} className="chart-row">
              <span className="chart-label">{a.arm_name}</span>
              <div className="chart-bar-wrap">
                <div className="chart-bar" style={{ width: `${Math.round(a.tool_exact_acc * 100)}%` }} />
              </div>
              <span className="chart-val">{(a.tool_exact_acc * 100).toFixed(0)}%/{(a.general_retention_acc * 100).toFixed(0)}%</span>
            </div>
          ))}
          <table style={{ marginTop: 12 }}>
            <thead>
              <tr><th>Arm</th><th>Trainable</th><th>Tool Acc</th><th>Retention</th><th>Size KB</th></tr>
            </thead>
            <tbody>
              {loraArms.map((a) => (
                <tr key={a.arm_name}>
                  <td>{a.arm_name}</td>
                  <td>{a.trainable_pct}%</td>
                  <td>{(a.tool_exact_acc * 100).toFixed(0)}%</td>
                  <td>{(a.general_retention_acc * 100).toFixed(0)}%</td>
                  <td>{a.size_kb.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {internalsBench && (
        <div className="grid-2">
          <div className="card">
            <h3>FlashAttention-2 Online Softmax (seq={internalsBench.flash_attention.seq_len})</h3>
            <div style={{ fontSize: 13, lineHeight: 1.7 }}>
              <div>Max Diff vs PyTorch SDPA: <strong>{internalsBench.flash_attention.max_abs_diff.toExponential(2)}</strong></div>
              <div>Memory Reduction: <strong>{internalsBench.flash_attention.memory_reduction_x}x</strong></div>
              <div>Naive O(N&sup2;) vs Tiled Buffer: <strong>{internalsBench.flash_attention.naive_attn_matrix_bytes.toLocaleString()} B &rarr; {internalsBench.flash_attention.tiled_work_buffer_bytes.toLocaleString()} B</strong></div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${Math.min(100, Math.round(100 / internalsBench.flash_attention.memory_reduction_x * 4))}%`,
                    background: "var(--ok)"
                  }}
                />
              </div>
            </div>
          </div>
          <div className="card">
            <h3>Continuous Batching &amp; Prefix KV-Cache</h3>
            <div style={{ fontSize: 13, lineHeight: 1.7 }}>
              <div>Prefix Cache Hit Rate: <strong>{(internalsBench.continuous_batching.prefix_hit_rate * 100).toFixed(1)}% ({internalsBench.continuous_batching.prefix_token_hits} tokens reused)</strong></div>
              <div>Padding Waste Eliminated: <strong>{internalsBench.continuous_batching.padding_waste_eliminated_pct}%</strong></div>
              <div>Forward Token Ops: <strong>{internalsBench.continuous_batching.static_forward_token_ops} &rarr; {internalsBench.continuous_batching.continuous_forward_token_ops} ({internalsBench.continuous_batching.compute_ops_reduction_x}x fewer ops)</strong></div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${Math.round(internalsBench.continuous_batching.padding_waste_eliminated_pct)}%`,
                    background: "var(--accent)"
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
