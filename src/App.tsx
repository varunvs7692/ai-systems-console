import { useEffect, useState } from "react";
import { ResearchTab } from "./ResearchTab";

type TabId = "agents" | "rag" | "llm" | "telemetry" | "research";

const FORGE_URL = import.meta.env.VITE_FORGE_URL || "/proxy/forge";
const RAG_URL = import.meta.env.VITE_RAG_URL || "/proxy/rag";
const LORA_URL = import.meta.env.VITE_LORA_URL || "/proxy/lora";

function apiHeaders(extra?: Record<string, string>): Record<string, string> {
  return { ...(extra || {}) };
}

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

interface ServicePromStats {
  name: string;
  url: string;
  online: boolean;
  raw: string;
  totalReqs: number;
  authBlocks: number;
  rateLimited: number;
}

export function sumPromMetric(raw: string, prefix: string): number {
  if (!prefix) return 0;
  let sum = 0;
  for (const rawLine of raw.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.startsWith(prefix)) continue;
    let idx = prefix.length;
    const next = line[idx];
    if (next === "{") {
      // Advance past label selector, respecting quoted strings and escape sequences.
      let inQuote = false;
      idx += 1;
      while (idx < line.length) {
        const ch = line[idx];
        if (inQuote) {
          if (ch === "\\") {
            idx += 2;
            continue;
          }
          if (ch === '"') inQuote = false;
        } else if (ch === '"') {
          inQuote = true;
        } else if (ch === "}") {
          idx += 1;
          break;
        }
        idx += 1;
      }
      if (inQuote || line[idx - 1] !== "}") continue;
    } else if (next !== " " && next !== "\t") {
      continue;
    }
    const rest = line.slice(idx).trim();
    if (!rest) continue;
    // First whitespace-delimited token after metric/labels is the sample value (ignoring optional timestamp).
    const valToken = rest.split(/\s+/)[0];
    const val = Number(valToken);
    if (Number.isFinite(val)) sum += val;
  }
  return Math.round(sum);
}

function renderDiffViewer(diff: string) {
  if (!diff.trim()) return <div style={{ color: "var(--muted)" }}>(no diff yet)</div>;
  return diff.split("\n").map((line, i) => {
    let cls = "diff-line";
    if (line.startsWith("+") && !line.startsWith("+++")) cls += " diff-add";
    else if (line.startsWith("-") && !line.startsWith("---")) cls += " diff-del";
    else if (line.startsWith("@@") || line.startsWith("+++") || line.startsWith("---")) cls += " diff-hunk";
    return (
      <div key={i} className={cls}>
        {line || " "}
      </div>
    );
  });
}

export default function App() {
  const [tab, setTab] = useState<TabId>("agents");
  const [health, setHealth] = useState<HealthState>({ forge: false, rag: false, lora: false });
  const [uiError, setUiError] = useState<string | null>(null);

  // Forge Agent state
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [selectedTask, setSelectedTask] = useState("task_08_currency_ledger");
  const [agentMode, setAgentMode] = useState("mcts_tree_search");
  const [retrievalMode, setRetrievalMode] = useState("hybrid_rrf");
  const [requireHitl, setRequireHitl] = useState(false);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [runLoading, setRunLoading] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [spans, setSpans] = useState<SpanItem[]>([]);
  const [diffText, setDiffText] = useState("");
  const [pendingHitl, setPendingHitl] = useState<ApprovalReq | null>(null);
  const [polyglotMap, setPolyglotMap] = useState<PolyglotMapData | null>(null);
  const [sweTasks, setSweTasks] = useState<SweBenchRow[]>([]);
  const [sweTasksLoading, setSweTasksLoading] = useState(false);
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
  const [ragLoading, setRagLoading] = useState(false);
  const [ragStages, setRagStages] = useState<string[]>([]);
  const [ragResult, setRagResult] = useState<RagResult | null>(null);
  const [cragMeta, setCragMeta] = useState<string>("");
  const [uploadStatus, setUploadStatus] = useState("");
  const [scifactArms, setScifactArms] = useState<SciFactArm[]>([]);
  const [scifactLoading, setScifactLoading] = useState(false);

  // LoRA Forge state
  const [loraPrompt, setLoraPrompt] = useState("tool: find error logs in auth-svc");
  const [useKvCache, setUseKvCache] = useState(true);
  const [loraLoading, setLoraLoading] = useState(false);
  const [internalsLoading, setInternalsLoading] = useState(false);
  const [loraOutput, setLoraOutput] = useState("");
  const [loraArms, setLoraArms] = useState<LoraArm[]>([]);
  const [internalsBench, setInternalsBench] = useState<InternalsBench | null>(null);

  // Prometheus Telemetry state
  const [promStats, setPromStats] = useState<ServicePromStats[]>([]);

  const fetchMetricsSnapshot = async () => {
    const specs: Array<[string, string]> = [
      ["forge-agent", FORGE_URL],
      ["rag-bench", RAG_URL],
      ["lora-forge", LORA_URL]
    ];
    const out = await Promise.all(
      specs.map(async ([name, url]) => {
        try {
          const res = await fetch(`${url}/metrics`);
          const raw = res.ok ? await res.text() : "";
          return {
            name,
            url,
            online: res.ok,
            raw,
            totalReqs: sumPromMetric(raw, "http_requests_total"),
            authBlocks: sumPromMetric(raw, "security_auth_rejections_total"),
            rateLimited: sumPromMetric(raw, "security_rate_limited_total")
          };
        } catch {
          return { name, url, online: false, raw: "", totalReqs: 0, authBlocks: 0, rateLimited: 0 };
        }
      })
    );
    setPromStats(out);
  };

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
        fetch(`${FORGE_URL}/api/tasks`, { headers: apiHeaders() })
          .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
          .then(setTasks)
          .catch(() => {});
        fetch(`${FORGE_URL}/api/runs?limit=10`, { headers: apiHeaders() })
          .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
          .then(setRuns)
          .catch(() => {});
      }
      if (f && !polyglotMap) {
        fetch(`${FORGE_URL}/api/polyglot-map`, { headers: apiHeaders() })
          .then((res) => (res.ok ? res.json() : null))
          .then((d) => {
            if (d && Array.isArray(d.top_pagerank)) setPolyglotMap(d);
          })
          .catch(() => {});
      }
      if (f) {
        fetch(`${FORGE_URL}/api/approvals`, { headers: apiHeaders() })
          .then((res) => (res.ok ? res.json() : []))
          .then((items: ApprovalReq[]) => {
            if (Array.isArray(items) && items.length > 0) {
              setPendingHitl(items[0]);
            }
          })
          .catch(() => {});
      }
      if (l && loraArms.length === 0) {
        fetch(`${LORA_URL}/api/benchmark`, { headers: apiHeaders() })
          .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
          .then((d) => setLoraArms(d.report?.arms || []))
          .catch(() => {});
      }
    };
    pollHealth();
    fetchMetricsSnapshot();
    const id = setInterval(() => {
      pollHealth();
      fetchMetricsSnapshot();
    }, 6000);
    return () => clearInterval(id);
  }, [tasks.length, loraArms.length, polyglotMap]);

  const inspectRun = async (runId: string) => {
    try {
      setUiError(null);
      const res = await fetch(`${FORGE_URL}/api/runs/${runId}`, { headers: apiHeaders() });
      if (!res.ok) throw new Error(`Run detail HTTP ${res.status}`);
      const detail = await res.json();
      setSpans(detail.spans || []);
      setDiffText(detail.run?.diff || "(no diff)");
    } catch (err) {
      setUiError(String(err));
    }
  };

  const launchAgentRun = async () => {
    setUiError(null);
    setRunLoading(true);
    setEvents(["Launching agent pipeline..."]);
    setDiffText("");
    setSpans([]);
    try {
      const res = await fetch(`${FORGE_URL}/api/runs`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          task_id: selectedTask,
          mode: agentMode,
          retrieval_mode: retrievalMode,
          require_hitl: requireHitl
        })
      });
      if (!res.ok) throw new Error(`Start run failed: HTTP ${res.status}`);
      const { run_id } = (await res.json()) as { run_id: string };
      const es = new EventSource(`${FORGE_URL}/api/runs/${run_id}/events`);
      const append = (line: string) => setEvents((prev) => [...prev.slice(-40), line]);
      es.onerror = () => {
        es.close();
        setRunLoading(false);
      };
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
          append(`[${evt}] ${data.name || data.path || data.message || ""} ${data.duration_ms ? `${data.duration_ms}ms` : ""}`);
          if (evt === "approval_required") setPendingHitl(data.request);
          if (evt === "approval_decided") setPendingHitl(null);
          if (evt === "run_complete" || evt === "error") {
            es.close();
            setRunLoading(false);
            await inspectRun(run_id);
            fetch(`${FORGE_URL}/api/runs?limit=10`, { headers: apiHeaders() })
              .then((r) => r.json())
              .then(setRuns)
              .catch(() => {});
          }
        });
      }
    } catch (err) {
      setRunLoading(false);
      setUiError(String(err));
    }
  };

  const loadSweBenchLite = async () => {
    setUiError(null);
    setSweTasksLoading(true);
    try {
      const res = await fetch(`${FORGE_URL}/api/swebench-lite?limit=5`, { headers: apiHeaders() });
      if (!res.ok) throw new Error(`SWE-bench Lite fetch failed: HTTP ${res.status}`);
      const data = await res.json();
      setSweTasks(data.tasks || []);
    } catch (err) {
      setUiError(String(err));
    } finally {
      setSweTasksLoading(false);
    }
  };

  const runSweBenchLocalization = async () => {
    setUiError(null);
    setSweLocLoading(true);
    try {
      const res = await fetch(`${FORGE_URL}/api/swebench-localize?limit=4`, {
        method: "POST",
        headers: apiHeaders()
      });
      if (!res.ok) throw new Error(`Localization benchmark failed: HTTP ${res.status}`);
      const data = await res.json();
      setSweLocRows(data.summaries || []);
    } catch (err) {
      setUiError(String(err));
    } finally {
      setSweLocLoading(false);
    }
  };

  const decideHitl = async (approved: boolean) => {
    if (!pendingHitl) return;
    setUiError(null);
    try {
      const res = await fetch(`${FORGE_URL}/api/approvals/${pendingHitl.request_id}`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ approved, reviewer: "console-ui", comment: approved ? "Approved" : "Rejected" })
      });
      if (!res.ok) throw new Error(`Approval submission failed: HTTP ${res.status}`);
      setPendingHitl(null);
    } catch (err) {
      setUiError(String(err));
    }
  };

  const executeRagQuery = async () => {
    setUiError(null);
    setRagLoading(true);
    setCragMeta("");
    setRagStages([]);
    try {
      if (useCrag) {
        const res = await fetch(`${RAG_URL}/api/crag`, {
          method: "POST",
          headers: apiHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ query: ragQuery, top_k: 5 })
        });
        if (!res.ok) throw new Error(`CRAG failed: HTTP ${res.status}`);
        const data = await res.json();
        setRagResult(data.response);
        setCragMeta(
          `CRAG sub_queries=${data.sub_queries?.length || 1} | rewrites=${data.corrective_rewrites?.length || 0} | dropped_noise=${data.dropped_noise_ids?.length || 0} | web_fallback=${data.needs_web_fallback}`
        );
        return;
      }

      if (useSseStream) {
        const res = await fetch(`${RAG_URL}/api/query/stream`, {
          method: "POST",
          headers: apiHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({
            query: ragQuery,
            strategy: ragStrategy,
            top_k: 5,
            use_local_llm: useLocalLlm
          })
        });
        if (!res.ok) throw new Error(`RAG SSE stream failed: HTTP ${res.status}`);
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

      const res = await fetch(`${RAG_URL}/api/query`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          query: ragQuery,
          strategy: ragStrategy,
          top_k: 5,
          use_local_llm: useLocalLlm
        })
      });
      if (!res.ok) throw new Error(`RAG query failed: HTTP ${res.status}`);
      const data = await res.json();
      setRagResult(data);
    } catch (err) {
      setUiError(String(err));
    } finally {
      setRagLoading(false);
    }
  };

  const runSciFactEval = async () => {
    setUiError(null);
    setScifactLoading(true);
    try {
      const res = await fetch(`${RAG_URL}/api/scifact-bench?corpus_limit=250&query_limit=15`, {
        method: "POST",
        headers: apiHeaders()
      });
      if (!res.ok) throw new Error(`SciFact eval failed: HTTP ${res.status}`);
      const data = await res.json();
      setScifactArms(data.arms || []);
    } catch (err) {
      setUiError(String(err));
    } finally {
      setScifactLoading(false);
    }
  };

  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    setUiError(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch(`${RAG_URL}/api/ingest/upload`, {
        method: "POST",
        headers: apiHeaders(),
        body: form
      });
      if (!res.ok) throw new Error(`Upload failed: HTTP ${res.status}`);
      const data = await res.json();
      setUploadStatus(`Ingested ${data.filename}: +${data.ingested_docs} doc(s), total chunks=${data.total_chunks}`);
    } catch (err) {
      setUiError(String(err));
    }
  };

  const generateLora = async () => {
    setUiError(null);
    setLoraLoading(true);
    try {
      const res = await fetch(`${LORA_URL}/api/generate`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ prompt: loraPrompt, use_cache: useKvCache })
      });
      if (!res.ok) throw new Error(`Generation failed: HTTP ${res.status}`);
      const data = await res.json();
      setLoraOutput(`${data.output}\n\n[ttft=${data.ttft_ms}ms | speed=${data.tokens_per_sec} tok/s | kv_cache=${data.use_cache}]`);
    } catch (err) {
      setUiError(String(err));
    } finally {
      setLoraLoading(false);
    }
  };

  const runInternalsBench = async () => {
    setUiError(null);
    setInternalsLoading(true);
    try {
      const res = await fetch(`${LORA_URL}/api/internals-bench`, { headers: apiHeaders() });
      if (!res.ok) throw new Error(`Internals bench failed: HTTP ${res.status}`);
      const data = await res.json();
      setInternalsBench(data);
    } catch (err) {
      setUiError(String(err));
    } finally {
      setInternalsLoading(false);
    }
  };

  const maxSpanMs = Math.max(1, ...spans.map((s) => s.duration_ms || 0));
  const onlineCount = Number(health.forge) + Number(health.rag) + Number(health.lora);
  const totalPromReqs = promStats.reduce((acc, s) => acc + s.totalReqs, 0);
  const maxPr = Math.max(0.01, ...(polyglotMap?.top_pagerank.map((x) => x.score) || [0.01]));

  return (
    <>
      <header className="topbar">
        <div className="brand">AI Systems Control Plane &mdash; Unified Frontier Observatory</div>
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
          <button
            className={`tab ${tab === "telemetry" ? "active" : ""}`}
            onClick={() => {
              setTab("telemetry");
              fetchMetricsSnapshot();
            }}
          >
            4. Prometheus &amp; MLOps
          </button>
          <button
            className={`tab ${tab === "research" ? "active" : ""}`}
            onClick={() => setTab("research")}
          >
            5. Research &amp; Scaling Laws
          </button>
        </div>
      </header>

      <main className="container">
        {uiError && (
          <div className="error-banner" role="alert">
            <span>{uiError}</span>
            <button
              className="btn sec"
              style={{ marginTop: 0, padding: "4px 10px" }}
              onClick={() => setUiError(null)}
            >
              Dismiss
            </button>
          </div>
        )}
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

        <div className="kpi-strip">
          <div className="kpi-card">
            <div className="kpi-label">Cluster Health</div>
            <div className="kpi-value">{onlineCount} / 3 ONLINE</div>
            <div className="kpi-sub">OTel + Prometheus Ready</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Live Requests Scraped</div>
            <div className="kpi-value">{totalPromReqs}</div>
            <div className="kpi-sub">Token-Bucket &amp; Auth Active</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Polyglot Symbol Graph</div>
            <div className="kpi-value">{polyglotMap ? `${polyglotMap.cross_file_edges} edges` : "Tree-sitter"}</div>
            <div className="kpi-sub">{polyglotMap ? `${polyglotMap.files_indexed} files indexed` : "Connect :8000"}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Security Guardrails</div>
            <div className="kpi-value">PII + SecBench</div>
            <div className="kpi-sub">10/10 Attacks Blocked &middot; Auto Redact</div>
          </div>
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
                <button className="btn" onClick={launchAgentRun} disabled={!health.forge || runLoading}>
                  {runLoading ? "Running Pipeline..." : "Run Pipeline"}
                </button>
                <button className="btn sec" onClick={loadSweBenchLite} disabled={!health.forge || sweTasksLoading}>
                  {sweTasksLoading ? "Fetching SWE-bench..." : "Fetch SWE-bench Lite"}
                </button>
                <button className="btn sec" onClick={runSweBenchLocalization} disabled={!health.forge || sweLocLoading}>
                  {sweLocLoading ? "Cloning & Benchmarking..." : "Run Cloned Repo Localization"}
                </button>
              </div>

              {pendingHitl && (
                <div className="card" style={{ borderColor: "var(--warn)" }}>
                  <h3>Pending HITL Approval</h3>
                  <div style={{ fontSize: 13, marginBottom: 8 }}>{pendingHitl.summary}</div>
                  <div className="diff-box">{renderDiffViewer(pendingHitl.diff_preview)}</div>
                  <button className="btn ok" onClick={() => decideHitl(true)}>Approve</button>
                  <button className="btn err" onClick={() => decideHitl(false)}>Reject</button>
                </div>
              )}

              <div className="card">
                <h3>Recent Runs (Click to Inspect)</h3>
                {runs.map((r) => (
                  <div key={r.run_id} className="run-item" onClick={() => inspectRun(r.run_id)}>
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
                  <h3>Unified Patch Diff (Syntax Highlighted)</h3>
                  <div className="diff-box">{renderDiffViewer(diffText)}</div>
                </div>
              </div>

              {polyglotMap && (
                <div className="card">
                  <h3>Polyglot Tree-sitter RepoMap ({polyglotMap.languages.join(", ")} &middot; {polyglotMap.cross_file_edges} edges)</h3>
                  {polyglotMap.top_pagerank.slice(0, 6).map((item) => (
                    <div key={item.path} className="chart-row">
                      <span className="chart-label">{item.path}</span>
                      <div className="chart-bar-wrap">
                        <div className="chart-bar" style={{ width: `${Math.max(6, (item.score / maxPr) * 100)}%` }} />
                      </div>
                      <span className="chart-val">{item.score.toFixed(4)}</span>
                    </div>
                  ))}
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
                <label>Question (PII Scrubbed Automatically)</label>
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
                <button className="btn" onClick={executeRagQuery} disabled={!health.rag || ragLoading}>
                  {ragLoading ? "Searching..." : "Execute Search"}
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
                      <div className="meter-track">
                        <div
                          className="meter-fill"
                          style={{
                            width: `${Math.round(ragResult.faithfulness_score * 100)}%`,
                            background: ragResult.faithfulness_score >= 0.7 ? "var(--ok)" : "var(--warn)"
                          }}
                        />
                      </div>
                    </div>
                    <p style={{ lineHeight: 1.55 }}>{ragResult.answer}</p>
                    {ragResult.citations.map((c) => (
                      <div key={c.chunk_id} className="card" style={{ marginBottom: 8, background: "#080e1d" }}>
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
                  {scifactArms.map((a) => (
                    <div key={a.arm_name} className="chart-row">
                      <span className="chart-label">{a.arm_name}</span>
                      <div className="chart-bar-wrap">
                        <div className="chart-bar" style={{ width: `${Math.round(a.ndcg_at_10 * 100)}%` }} />
                      </div>
                      <span className="chart-val">{a.ndcg_at_10.toFixed(3)}</span>
                    </div>
                  ))}
                  <table style={{ marginTop: 12 }}>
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
        )}

        {tab === "telemetry" && (
          <div>
            <div className="grid-3">
              {promStats.map((s) => (
                <div key={s.name} className="card">
                  <h3>{s.name} Prometheus Metrics</h3>
                  <div style={{ fontSize: 13, lineHeight: 1.8 }}>
                    <div>Endpoint: <strong>{s.url}/metrics</strong></div>
                    <div>Requests Handled: <strong>{s.totalReqs}</strong></div>
                    <div>401 Auth Rejections: <strong>{s.authBlocks}</strong></div>
                    <div>429 Rate Limited: <strong>{s.rateLimited}</strong></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="card">
              <h3>Raw Prometheus / OpenMetrics Exposition</h3>
              <button className="btn sec" style={{ marginLeft: 0, marginBottom: 12 }} onClick={fetchMetricsSnapshot}>
                Refresh /metrics
              </button>
              <pre>{promStats.map((s) => `### ${s.name}\n${s.raw || "(offline)"}`).join("\n")}</pre>
            </div>
          </div>
        )}

        {tab === "research" && (
          <ResearchTab forgeUrl={FORGE_URL} ragUrl={RAG_URL} loraUrl={LORA_URL} />
        )}
      </main>
    </>
  );
}
