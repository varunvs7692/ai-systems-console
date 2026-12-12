import { useEffect, useState } from "react";

type TabId = "agents" | "rag" | "llm";

const FORGE_URL = "http://127.0.0.1:8000";
const RAG_URL = "http://127.0.0.1:8001";
const LORA_URL = "http://127.0.0.1:8002";

interface HealthState {
  forge: boolean;
  rag: boolean;
  lora: boolean;
}

interface TaskItem {
  task_id: string;
  title: string;
  difficulty: string;
}

interface SpanItem {
  name: string;
  stage: string;
  duration_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
}

interface RunSummary {
  run_id: string;
  task_id: string;
  mode: string;
  resolved: boolean;
  cost_usd: number;
  latency_ms: number;
  diff?: string;
}

interface ApprovalReq {
  request_id: string;
  summary: string;
  reason: string;
  diff_preview: string;
}

interface PolyglotRank {
  path: string;
  score: number;
}

interface PolyglotMapData {
  languages: string[];
  files_indexed: number;
  cross_file_edges: number;
  top_pagerank: PolyglotRank[];
}

interface SweBenchRow {
  task_id: string;
  repo: string;
  description: string;
}

interface SweLocRow {
  mode: string;
  tasks_evaluated: number;
  mean_repo_files: number;
  recall_at_1: number;
  recall_at_5: number;
  mrr: number;
  mean_latency_ms: number;
}

interface RagCitation {
  chunk_id: string;
  heading_path: string;
  score: number;
  excerpt: string;
}

interface RagResult {
  answer: string;
  abstained: boolean;
  faithfulness_score: number;
  cache_hit: boolean;
  latency_ms: number;
  citations: RagCitation[];
}

interface SciFactArm {
  arm_name: string;
  corpus_docs: number;
  num_queries: number;
  recall_at_1: number;
  recall_at_10: number;
  mrr_at_10: number;
  ndcg_at_10: number;
  p95_latency_ms: number;
}

interface LoraArm {
  arm_name: string;
  trainable_params: number;
  trainable_pct: number;
  size_kb: number;
  json_valid_rate: number;
  tool_exact_acc: number;
  general_retention_acc: number;
  decode_tokens_per_sec: number;
}

interface InternalsBench {
  flash_attention: {
    seq_len: number;
    max_abs_diff: number;
    naive_attn_matrix_bytes: number;
    tiled_work_buffer_bytes: number;
    memory_reduction_x: number;
    flash_ms: number;
  };
  continuous_batching: {
    num_requests: number;
    prefix_token_hits: number;
    prefix_hit_rate: number;
    padding_waste_eliminated_pct: number;
    compute_ops_reduction_x: number;
    static_forward_token_ops: number;
    continuous_forward_token_ops: number;
  };
}

export default function App() {
  const [tab, setTab] = useState<TabId>("agents");
  const [health, setHealth] = useState<HealthState>({ forge: false, rag: false, lora: false });

  // Forge Agent state
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [selectedTask, setSelectedTask] = useState("task_08_currency_ledger");
  const [agentMode, setAgentMode] = useState("multi_agent");
  const [retrievalMode, setRetrievalMode] = useState("hybrid_rrf");
  const [requireHitl, setRequireHitl] = useState(false);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [events, setEvents] = useState<string[]>([]);
  const [spans, setSpans] = useState<SpanItem[]>([]);
  const [diffText, setDiffText] = useState("");
  const [pendingHitl, setPendingHitl] = useState<ApprovalReq | null>(null);
  const [polyglotMap, setPolyglotMap] = useState<PolyglotMapData | null>(null);
  const [sweTasks, setSweTasks] = useState<SweBenchRow[]>([]);
  const [sweLocRows, setSweLocRows] = useState<SweLocRow[]>([]);
  const [sweLocLoading, setSweLocLoading] = useState(false);

  // RAG Bench state
  const [ragQuery, setRagQuery] = useState(
    "How do OpenTelemetry traces and HITL guardrails secure coding agents?"
  );
  const [ragStrategy, setRagStrategy] = useState("contextual_hyde_crossencoder");
  const [useCrag, setUseCrag] = useState(false);
  const [useLocalLlm, setUseLocalLlm] = useState(false);
  const [useSseStream, setUseSseStream] = useState(true);
  const [ragStages, setRagStages] = useState<string[]>([]);
  const [ragResult, setRagResult] = useState<RagResult | null>(null);
  const [cragMeta, setCragMeta] = useState<string>("");
  const [uploadStatus, setUploadStatus] = useState("");
  const [scifactArms, setScifactArms] = useState<SciFactArm[]>([]);
  const [scifactLoading, setScifactLoading] = useState(false);

  // LoRA Forge state
  const [loraPrompt, setLoraPrompt] = useState("tool: find error logs in auth-svc");
  const [useKvCache, setUseKvCache] = useState(true);
  const [loraOutput, setLoraOutput] = useState("");
  const [loraArms, setLoraArms] = useState<LoraArm[]>([]);
  const [internalsBench, setInternalsBench] = useState<InternalsBench | null>(null);

  useEffect(() => {
    const pollHealth = async () => {
      const check = async (url: string) => {
        try {
          const r = await fetch(`${url}/health`);
          return r.ok;
        } catch {
          return false;
        }
      };
      const [f, r, l] = await Promise.all([check(FORGE_URL), check(RAG_URL), check(LORA_URL)]);
      setHealth({ forge: f, rag: r, lora: l });
      if (f && tasks.length === 0) {
        fetch(`${FORGE_URL}/api/tasks`).then((res) => res.json()).then(setTasks).catch(() => {});
        fetch(`${FORGE_URL}/api/runs?limit=10`).then((res) => res.json()).then(setRuns).catch(() => {});
        fetch(`${FORGE_URL}/api/polyglot-map`).then((res) => res.json()).then(setPolyglotMap).catch(() => {});
      }
      if (l && loraArms.length === 0) {
        fetch(`${LORA_URL}/api/benchmark`)
          .then((res) => res.json())
          .then((d) => setLoraArms(d.report?.arms || []))
          .catch(() => {});
      }
    };
    pollHealth();
    const id = setInterval(pollHealth, 6000);
    return () => clearInterval(id);
  }, [tasks.length, loraArms.length]);

  const launchAgentRun = async () => {
    setEvents(["Launching agent pipeline..."]);
    setDiffText("");
    setSpans([]);
    const res = await fetch(`${FORGE_URL}/api/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task_id: selectedTask,
        mode: agentMode,
        retrieval_mode: retrievalMode,
        require_hitl: requireHitl
      })
    });
    const { run_id } = (await res.json()) as { run_id: string };
    const es = new EventSource(`${FORGE_URL}/api/runs/${run_id}/events`);

    const append = (line: string) => setEvents((prev) => [...prev.slice(-40), line]);
    for (const evt of [
      "span_start",
      "span_end",
      "patch_applied",
      "approval_required",
      "approval_decided",
      "run_complete",
      "error"
    ]) {
      es.addEventListener(evt, async (ev) => {
        const data = JSON.parse((ev as MessageEvent).data);
        append(`[${evt}] ${data.name || data.path || ""} ${data.duration_ms ? `${data.duration_ms}ms` : ""}`);
        if (evt === "approval_required") setPendingHitl(data.request);
        if (evt === "approval_decided") setPendingHitl(null);
        if (evt === "run_complete" || evt === "error") {
          es.close();
          const detail = await fetch(`${FORGE_URL}/api/runs/${run_id}`).then((r) => r.json());
          setSpans(detail.spans || []);
          setDiffText(detail.run?.diff || "(no diff)");
          fetch(`${FORGE_URL}/api/runs?limit=10`).then((r) => r.json()).then(setRuns).catch(() => {});
        }
      });
    }
  };

  const loadSweBenchLite = async () => {
    const res = await fetch(`${FORGE_URL}/api/swebench-lite?limit=5`).then((r) => r.json());
    setSweTasks(res.tasks || []);
  };

  const runSweBenchLocalization = async () => {
    setSweLocLoading(true);
    try {
      const res = await fetch(`${FORGE_URL}/api/swebench-localize?limit=4`, {
        method: "POST"
      }).then((r) => r.json());
      setSweLocRows(res.summaries || []);
    } finally {
      setSweLocLoading(false);
    }
  };

  const decideHitl = async (approved: boolean) => {
    if (!pendingHitl) return;
    await fetch(`${FORGE_URL}/api/approvals/${pendingHitl.request_id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approved, reviewer: "console-ui", comment: approved ? "Approved" : "Rejected" })
    });
  };

  const executeRagQuery = async () => {
    setCragMeta("");
    setRagStages([]);
    if (useCrag) {
      const data = await fetch(`${RAG_URL}/api/crag`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: ragQuery, top_k: 5 })
      }).then((r) => r.json());
      setRagResult(data.response);
      setCragMeta(
        `CRAG sub_queries=${data.sub_queries?.length || 1} | rewrites=${data.corrective_rewrites?.length || 0} | dropped_noise=${data.dropped_noise_ids?.length || 0} | web_fallback=${data.needs_web_fallback}`
      );
      return;
    }

    if (useSseStream) {
      const res = await fetch(`${RAG_URL}/api/query/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: ragQuery,
          strategy: ragStrategy,
          top_k: 5,
          use_local_llm: useLocalLlm
        })
      });
      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buf = "";
      const processBlock = (block: string) => {
        const dataLine = block.split("\n").find((l) => l.startsWith("data:"));
        if (!dataLine) return;
        try {
          const evt = JSON.parse(dataLine.slice(5).trim());
          if (evt.stage === "complete" && evt.response) {
            setRagResult(evt.response);
          } else if (evt.stage) {
            setRagStages((prev) =>
              prev.some((s) => s.startsWith(`[${evt.stage}]`))
                ? prev
                : [...prev, `[${evt.stage}] ${evt.detail}`]
            );
          }
        } catch {
          // ignore malformed partial frame
        }
      };
      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          if (buf.trim()) processBlock(buf);
          break;
        }
        buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
        const frames = buf.split("\n\n");
        buf = frames.pop() || "";
        for (const frame of frames) {
          processBlock(frame);
        }
      }
      return;
    }

    const data = await fetch(`${RAG_URL}/api/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: ragQuery,
        strategy: ragStrategy,
        top_k: 5,
        use_local_llm: useLocalLlm
      })
    }).then((r) => r.json());
    setRagResult(data);
  };

  const runSciFactEval = async () => {
    setScifactLoading(true);
    try {
      const res = await fetch(`${RAG_URL}/api/scifact-bench?corpus_limit=250&query_limit=15`, {
        method: "POST"
      }).then((r) => r.json());
      setScifactArms(res.arms || []);
    } finally {
      setScifactLoading(false);
    }
  };

  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${RAG_URL}/api/ingest/upload`, { method: "POST", body: form });
    const data = await res.json();
    setUploadStatus(`Ingested ${data.filename}: +${data.ingested_docs} doc(s), total chunks=${data.total_chunks}`);
  };

  const generateLora = async () => {
    const res = await fetch(`${LORA_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: loraPrompt, use_cache: useKvCache })
    }).then((r) => r.json());
    setLoraOutput(`${res.output}\n\n[ttft=${res.ttft_ms}ms | speed=${res.tokens_per_sec} tok/s | kv_cache=${res.use_cache}]`);
  };

  const runInternalsBench = async () => {
    const res = await fetch(`${LORA_URL}/api/internals-bench`).then((r) => r.json());
    setInternalsBench(res);
  };

  const maxSpanMs = Math.max(1, ...spans.map((s) => s.duration_ms || 0));

  return (
    <>
      <header className="topbar">
        <div className="brand">AI Systems Control Plane &mdash; Unified Frontier Console</div>
        <div className="tabs">
          <button className={`tab ${tab === "agents" ? "active" : ""}`} onClick={() => setTab("agents")}>
            1. Forge Agent, MCTS &amp; Tree-sitter
          </button>
          <button className={`tab ${tab === "rag" ? "active" : ""}`} onClick={() => setTab("rag")}>
            2. Contextual RAG, HyDE &amp; SciFact
          </button>
          <button className={`tab ${tab === "llm" ? "active" : ""}`} onClick={() => setTab("llm")}>
            3. LoRA, FlashAttn &amp; Batching
          </button>
        </div>
      </header>

      <main className="container">
        <div className="status-bar">
          <span className={`pill ${health.forge ? "online" : ""}`}>
            forge-agent (:8000): {health.forge ? "ONLINE" : "OFFLINE"}
          </span>
          <span className={`pill ${health.rag ? "online" : ""}`}>
            rag-bench (:8001): {health.rag ? "ONLINE" : "OFFLINE"}
          </span>
          <span className={`pill ${health.lora ? "online" : ""}`}>
            lora-forge (:8002): {health.lora ? "ONLINE" : "OFFLINE"}
          </span>
        </div>

        {tab === "agents" && (
          <div className="grid">
            <div>
              <div className="card">
                <h3>Launch Sandboxed Agent</h3>
                <label>Benchmark Task</label>
                <select value={selectedTask} onChange={(e) => setSelectedTask(e.target.value)}>
                  {(tasks.length ? tasks : [{ task_id: "task_08_currency_ledger", title: "Currency ledger split", difficulty: "hard" }]).map((t) => (
                    <option key={t.task_id} value={t.task_id}>
                      {t.task_id} [{t.difficulty}]
                    </option>
                  ))}
                </select>
                <label>Orchestration Mode</label>
                <select value={agentMode} onChange={(e) => setAgentMode(e.target.value)}>
                  <option value="mcts_tree_search">MCTS UCB1 Tree Search + Reflexion</option>
                  <option value="multi_agent">Multi-Agent (Hybrid RRF + Critic)</option>
                  <option value="best_of_n">Best-of-N Parallel Swarm</option>
                  <option value="single_agent">Single-Agent Baseline</option>
                </select>
                <label>Retrieval Backend</label>
                <select value={retrievalMode} onChange={(e) => setRetrievalMode(e.target.value)}>
                  <option value="hybrid_rrf">Hybrid RRF + Tree-sitter PageRank</option>
                  <option value="neural_rerank">BGE-small + MS-MARCO CrossEncoder</option>
                  <option value="bm25">Okapi BM25</option>
                  <option value="grep">Grep Baseline</option>
                </select>
                <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12 }}>
                  <input
                    type="checkbox"
                    style={{ width: "auto" }}
                    checked={requireHitl}
                    onChange={(e) => setRequireHitl(e.target.checked)}
                  />
                  Require HITL Patch Approval
                </label>
                <button className="btn" onClick={launchAgentRun} disabled={!health.forge}>
                  Run Pipeline
                </button>
                <button className="btn sec" onClick={loadSweBenchLite} disabled={!health.forge}>
                  Fetch SWE-bench Lite
                </button>
                <button className="btn sec" onClick={runSweBenchLocalization} disabled={!health.forge || sweLocLoading}>
                  {sweLocLoading ? "Cloning & Benchmarking..." : "Run Cloned Repo Localization"}
                </button>
              </div>

              {pendingHitl && (
                <div className="card" style={{ borderColor: "var(--warn)" }}>
                  <h3>Pending HITL Approval</h3>
                  <div style={{ fontSize: 13, marginBottom: 8 }}>{pendingHitl.summary}</div>
                  <pre>{pendingHitl.diff_preview}</pre>
                  <button className="btn ok" onClick={() => decideHitl(true)}>Approve</button>
                  <button className="btn err" onClick={() => decideHitl(false)}>Reject</button>
                </div>
              )}

              <div className="card">
                <h3>Recent Runs</h3>
                {runs.map((r) => (
                  <div key={r.run_id} style={{ padding: "6px 0", borderBottom: "1px solid var(--border)", fontSize: 12 }}>
                    <strong style={{ color: r.resolved ? "var(--ok)" : "var(--err)" }}>
                      {r.resolved ? "PASS" : "FAIL"}
                    </strong>{" "}
                    {r.task_id} &middot; {r.mode} &middot; ${r.cost_usd.toFixed(5)}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="card">
                <h3>Live SSE Span Stream</h3>
                <pre>{events.join("\n") || "Waiting for run..."}</pre>
              </div>
              <div className="grid-2">
                <div className="card">
                  <h3>OpenTelemetry Waterfall</h3>
                  <table>
                    <thead>
                      <tr><th>Span</th><th>Stage</th><th>ms</th><th>Bar</th></tr>
                    </thead>
                    <tbody>
                      {spans.map((s, idx) => (
                        <tr key={idx}>
                          <td>{s.name}</td>
                          <td>{s.stage}</td>
                          <td>{s.duration_ms.toFixed(1)}</td>
                          <td style={{ width: 90 }}>
                            <div className="wf-bar" style={{ width: `${Math.max(8, (s.duration_ms / maxSpanMs) * 100)}%` }} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="card">
                  <h3>Unified Patch Diff</h3>
                  <pre>{diffText || "(no diff yet)"}</pre>
                </div>
              </div>

              {polyglotMap && (
                <div className="card">
                  <h3>Polyglot Tree-sitter RepoMap ({polyglotMap.languages.join(", ")} &middot; {polyglotMap.cross_file_edges} edges)</h3>
                  <table>
                    <thead>
                      <tr><th>File</th><th>NetworkX PageRank</th></tr>
                    </thead>
                    <tbody>
                      {polyglotMap.top_pagerank.slice(0, 6).map((item) => (
                        <tr key={item.path}>
                          <td>{item.path}</td>
                          <td>{item.score.toFixed(5)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sweLocRows.length > 0 && (
                <div className="card">
                  <h3>Cloned GitHub SWE-bench_Lite Localization (avg {sweLocRows[0].mean_repo_files} files/repo)</h3>
                  <table>
                    <thead>
                      <tr><th>Mode</th><th>Tasks</th><th>R@1</th><th>R@5</th><th>MRR</th><th>ms</th></tr>
                    </thead>
                    <tbody>
                      {sweLocRows.map((row) => (
                        <tr key={row.mode}>
                          <td>{row.mode}</td>
                          <td>{row.tasks_evaluated}</td>
                          <td>{(row.recall_at_1 * 100).toFixed(1)}%</td>
                          <td>{(row.recall_at_5 * 100).toFixed(1)}%</td>
                          <td>{row.mrr.toFixed(3)}</td>
                          <td>{row.mean_latency_ms}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sweTasks.length > 0 && (
                <div className="card">
                  <h3>Verified princeton-nlp/SWE-bench_Lite Instances</h3>
                  {sweTasks.map((s) => (
                    <div key={s.task_id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)", fontSize: 12 }}>
                      <strong style={{ color: "var(--accent)" }}>{s.task_id}</strong> ({s.repo})
                      <div style={{ color: "var(--muted)", marginTop: 4 }}>{s.description}...</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "rag" && (
          <div className="grid">
            <div>
              <div className="card">
                <h3>Query &amp; Retrieval Strategy</h3>
                <label>Question</label>
                <textarea rows={3} value={ragQuery} onChange={(e) => setRagQuery(e.target.value)} />
                <label>Strategy</label>
                <select value={ragStrategy} onChange={(e) => setRagStrategy(e.target.value)} disabled={useCrag}>
                  <option value="contextual_hyde_crossencoder">Contextual HyDE + MS-MARCO CrossEncoder</option>
                  <option value="neural_colbert_maxsim">Neural ColBERT MaxSim (BGE Tokens)</option>
                  <option value="neural_bge_crossencoder">Neural BGE + MS-MARCO CrossEncoder</option>
                  <option value="graph_hybrid_rrf">GraphRAG + Hybrid RRF</option>
                  <option value="colbert_maxsim">ColBERT Late-Interaction MaxSim</option>
                  <option value="hybrid_rrf_rerank">Hybrid RRF + MMR Rerank</option>
                </select>
                <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                  <input type="checkbox" style={{ width: "auto" }} checked={useLocalLlm} onChange={(e) => setUseLocalLlm(e.target.checked)} />
                  Use Local SmolLM2-135M + NLI Entailment Judge
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                  <input type="checkbox" style={{ width: "auto" }} checked={useSseStream} onChange={(e) => setUseSseStream(e.target.checked)} disabled={useCrag} />
                  Stream SSE Stages (/api/query/stream)
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                  <input type="checkbox" style={{ width: "auto" }} checked={useCrag} onChange={(e) => setUseCrag(e.target.checked)} />
                  Enable Corrective RAG (CRAG) Multi-Hop Agent
                </label>
                <button className="btn" onClick={executeRagQuery} disabled={!health.rag}>
                  Execute Search
                </button>
                <button className="btn sec" onClick={runSciFactEval} disabled={!health.rag || scifactLoading}>
                  {scifactLoading ? "Running SciFact..." : "Run BeIR/SciFact Eval"}
                </button>
              </div>
              <div className="card">
                <h3>Multimodal Upload (PDF / PNG / MD)</h3>
                <input
                  type="file"
                  accept=".pdf,.md,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
                />
                {uploadStatus && <p style={{ fontSize: 12, color: "var(--ok)" }}>{uploadStatus}</p>}
              </div>
            </div>

            <div>
              {ragStages.length > 0 && (
                <div className="card">
                  <h3>Live SSE RAG Trace</h3>
                  <pre>{ragStages.join("\n")}</pre>
                </div>
              )}

              <div className="card">
                <h3>Grounded Answer &amp; Faithfulness Judge</h3>
                {cragMeta && <p style={{ fontSize: 12, color: "var(--accent)" }}>{cragMeta}</p>}
                {ragResult ? (
                  <>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 8 }}>
                      Faithfulness: <strong>{ragResult.faithfulness_score}</strong> &middot; Abstained:{" "}
                      <strong>{String(ragResult.abstained)}</strong> &middot; Cache Hit:{" "}
                      <strong>{String(ragResult.cache_hit)}</strong> &middot; {ragResult.latency_ms}ms
                    </div>
                    <p style={{ lineHeight: 1.55 }}>{ragResult.answer}</p>
                    {ragResult.citations.map((c) => (
                      <div key={c.chunk_id} className="card" style={{ marginBottom: 8, background: "#0a0f18" }}>
                        <strong style={{ fontSize: 12, color: "var(--accent)" }}>{c.chunk_id}</strong>{" "}
                        <span style={{ fontSize: 12, color: "var(--muted)" }}>({c.heading_path})</span>
                        <div style={{ fontSize: 12, marginTop: 4 }}>{c.excerpt}</div>
                      </div>
                    ))}
                  </>
                ) : (
                  <p style={{ color: "var(--muted)", fontSize: 13 }}>Run a query against rag-bench (:8001).</p>
                )}
              </div>

              {scifactArms.length > 0 && (
                <div className="card">
                  <h3>Public Academic BeIR/SciFact Benchmark ({scifactArms[0].corpus_docs} docs &middot; {scifactArms[0].num_queries} queries)</h3>
                  <table>
                    <thead>
                      <tr><th>Arm</th><th>R@1</th><th>R@10</th><th>MRR@10</th><th>NDCG@10</th><th>p95 ms</th></tr>
                    </thead>
                    <tbody>
                      {scifactArms.map((a) => (
                        <tr key={a.arm_name}>
                          <td>{a.arm_name}</td>
                          <td>{a.recall_at_1.toFixed(3)}</td>
                          <td>{a.recall_at_10.toFixed(3)}</td>
                          <td>{a.mrr_at_10.toFixed(3)}</td>
                          <td>{a.ndcg_at_10.toFixed(3)}</td>
                          <td>{a.p95_latency_ms}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "llm" && (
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
                <button className="btn" onClick={generateLora} disabled={!health.lora}>
                  Generate Tokens
                </button>
                <button className="btn sec" onClick={runInternalsBench} disabled={!health.lora}>
                  Benchmark FlashAttn &amp; Batching
                </button>
                <pre style={{ marginTop: 12 }}>{loraOutput || "(output appears here)"}</pre>
              </div>
              <div className="card">
                <h3>LoRA, Forgetting &amp; INT8 Ablation Matrix</h3>
                <table>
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
                  </div>
                </div>
                <div className="card">
                  <h3>Continuous Batching &amp; Prefix KV-Cache</h3>
                  <div style={{ fontSize: 13, lineHeight: 1.7 }}>
                    <div>Prefix Cache Hit Rate: <strong>{(internalsBench.continuous_batching.prefix_hit_rate * 100).toFixed(1)}% ({internalsBench.continuous_batching.prefix_token_hits} tokens reused)</strong></div>
                    <div>Padding Waste Eliminated: <strong>{internalsBench.continuous_batching.padding_waste_eliminated_pct}%</strong></div>
                    <div>Forward Token Ops: <strong>{internalsBench.continuous_batching.static_forward_token_ops} &rarr; {internalsBench.continuous_batching.continuous_forward_token_ops} ({internalsBench.continuous_batching.compute_ops_reduction_x}x fewer ops)</strong></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}
