import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CommandPalette, type PaletteCommand } from "./components/CommandPalette";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ResearchTab } from "./ResearchTab";
import { AgentsTab } from "./tabs/AgentsTab";
import { LlmTab } from "./tabs/LlmTab";
import { RagTab } from "./tabs/RagTab";
import { TelemetryTab } from "./tabs/TelemetryTab";
import {
  isHealthyJson,
  isPrometheusText,
  safeJsonParseObject,
  safeParseJson,
  safeParseJsonObject,
  sumPromMetric,
} from "./telemetry";
import type {
  ApprovalReq,
  HealthState,
  InternalsBench,
  LoraArm,
  PolyglotMapData,
  RagResult,
  RouteDecision,
  RunSummary,
  SciFactArm,
  ServicePromStats,
  SpanItem,
  SweBenchRow,
  SweLocRow,
  TabId,
  TaskItem,
} from "./types";
import { buildSnapshotMarkdown, triggerDownload } from "./utils/snapshot";

export { sumPromMetric };

const FORGE_URL = import.meta.env.VITE_FORGE_URL || "/proxy/forge";
const RAG_URL = import.meta.env.VITE_RAG_URL || "/proxy/rag";
const LORA_URL = import.meta.env.VITE_LORA_URL || "/proxy/lora";

function apiHeaders(extra?: Record<string, string>): Record<string, string> {
  return { ...(extra || {}) };
}

export default function App() {
  const [tab, setTab] = useState<TabId>("agents");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pollingPaused, setPollingPaused] = useState(false);
  const [health, setHealth] = useState<HealthState>({ forge: false, rag: false, lora: false });
  const [uiError, setUiError] = useState<string | null>(null);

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
  const [sarifStatus, setSarifStatus] = useState("");
  const [sarifLoading, setSarifLoading] = useState(false);

  const [ragQuery, setRagQuery] = useState(
    "How do OpenTelemetry traces and HITL guardrails secure coding agents?"
  );
  const [ragStrategy, setRagStrategy] = useState("contextual_hyde_crossencoder");
  const [useCrag, setUseCrag] = useState(false);
  const [autoRoute, setAutoRoute] = useState(false);
  const [routeDecision, setRouteDecision] = useState<RouteDecision | null>(null);
  const [useLocalLlm, setUseLocalLlm] = useState(false);
  const [useSseStream, setUseSseStream] = useState(true);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragStages, setRagStages] = useState<string[]>([]);
  const [ragResult, setRagResult] = useState<RagResult | null>(null);
  const [cragMeta, setCragMeta] = useState<string>("");
  const [uploadStatus, setUploadStatus] = useState("");
  const [scifactArms, setScifactArms] = useState<SciFactArm[]>([]);
  const [scifactLoading, setScifactLoading] = useState(false);

  const [loraPrompt, setLoraPrompt] = useState("tool: find error logs in auth-svc");
  const [useKvCache, setUseKvCache] = useState(true);
  const [useOpenAiCompat, setUseOpenAiCompat] = useState(false);
  const [loraLoading, setLoraLoading] = useState(false);
  const [internalsLoading, setInternalsLoading] = useState(false);
  const [loraOutput, setLoraOutput] = useState("");
  const [loraArms, setLoraArms] = useState<LoraArm[]>([]);
  const [internalsBench, setInternalsBench] = useState<InternalsBench | null>(null);
  const [promStats, setPromStats] = useState<ServicePromStats[]>([]);

  const mountedRef = useRef(true);
  const hasTasksRef = useRef(false);
  const hasLoraArmsRef = useRef(false);
  const hasPolyglotRef = useRef(false);
  const activeEventSourceRef = useRef<EventSource | null>(null);
  const metricsAbortRef = useRef<AbortController | null>(null);
  const ragAbortRef = useRef<AbortController | null>(null);

  hasTasksRef.current = tasks.length > 0;
  hasLoraArmsRef.current = loraArms.length > 0;
  hasPolyglotRef.current = polyglotMap !== null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeEventSourceRef.current?.close();
      activeEventSourceRef.current = null;
      metricsAbortRef.current?.abort();
      ragAbortRef.current?.abort();
    };
  }, []);

  const fetchMetricsSnapshot = useCallback(async () => {
    metricsAbortRef.current?.abort();
    const controller = new AbortController();
    metricsAbortRef.current = controller;
    const specs: Array<[string, string]> = [
      ["forge-agent", FORGE_URL],
      ["rag-bench", RAG_URL],
      ["lora-forge", LORA_URL],
    ];
    const out = await Promise.all(
      specs.map(async ([name, url]): Promise<ServicePromStats> => {
        try {
          const res = await fetch(`${url}/metrics`, { signal: controller.signal });
          if (!res.ok) {
            return { name, url, online: false, status: res.status, raw: "", totalReqs: 0, authBlocks: 0, rateLimited: 0, piiRedactions: 0 };
          }
          const raw = await res.text();
          if (!isPrometheusText(res, raw)) {
            return { name, url, online: false, status: res.status, raw: "", totalReqs: 0, authBlocks: 0, rateLimited: 0, piiRedactions: 0 };
          }
          return {
            name,
            url,
            online: true,
            status: res.status,
            raw,
            totalReqs: sumPromMetric(raw, "http_requests_total"),
            authBlocks: sumPromMetric(raw, "security_auth_rejections_total"),
            rateLimited: sumPromMetric(raw, "security_rate_limited_total"),
            piiRedactions: sumPromMetric(raw, "pii_redactions_total"),
          };
        } catch {
          return { name, url, online: false, raw: "", totalReqs: 0, authBlocks: 0, rateLimited: 0, piiRedactions: 0 };
        }
      })
    );
    if (!controller.signal.aborted && mountedRef.current) setPromStats(out);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const pollHealth = async () => {
      const check = async (url: string) => {
        try {
          const r = await fetch(`${url}/health`, { signal });
          return await isHealthyJson(r);
        } catch {
          return false;
        }
      };
      const [f, r, l] = await Promise.all([check(FORGE_URL), check(RAG_URL), check(LORA_URL)]);
      if (signal.aborted || !mountedRef.current) return;
      setHealth({ forge: f, rag: r, lora: l });
      if (f && !hasTasksRef.current) {
        fetch(`${FORGE_URL}/api/tasks`, { headers: apiHeaders(), signal })
          .then((res) => safeParseJson(res))
          .then((items) => {
            if (!signal.aborted && mountedRef.current && Array.isArray(items)) setTasks(items as TaskItem[]);
          })
          .catch(() => {});
        fetch(`${FORGE_URL}/api/runs?limit=10`, { headers: apiHeaders(), signal })
          .then((res) => safeParseJson(res))
          .then((items) => {
            if (!signal.aborted && mountedRef.current && Array.isArray(items)) setRuns(items as RunSummary[]);
          })
          .catch(() => {});
      }
      if (f && !hasPolyglotRef.current) {
        fetch(`${FORGE_URL}/api/polyglot-map`, { headers: apiHeaders(), signal })
          .then((res) => safeParseJsonObject(res))
          .then((d) => {
            if (!signal.aborted && mountedRef.current && d && Array.isArray(d.top_pagerank)) {
              setPolyglotMap(d as unknown as PolyglotMapData);
            }
          })
          .catch(() => {});
      }
      if (f) {
        fetch(`${FORGE_URL}/api/approvals`, { headers: apiHeaders(), signal })
          .then((res) => safeParseJson(res))
          .then((items) => {
            if (!signal.aborted && mountedRef.current && Array.isArray(items) && items.length > 0) {
              setPendingHitl(items[0] as ApprovalReq);
            }
          })
          .catch(() => {});
      }
      if (l && !hasLoraArmsRef.current) {
        fetch(`${LORA_URL}/api/benchmark`, { headers: apiHeaders(), signal })
          .then((res) => safeParseJsonObject(res))
          .then((d) => {
            const report = d?.report && typeof d.report === "object" ? (d.report as Record<string, unknown>) : null;
            if (!signal.aborted && mountedRef.current && Array.isArray(report?.arms)) {
              setLoraArms(report.arms as LoraArm[]);
            }
          })
          .catch(() => {});
      }
    };
    void pollHealth();
    void fetchMetricsSnapshot();
    if (pollingPaused) return () => controller.abort();
    const id = setInterval(() => {
      void pollHealth();
      void fetchMetricsSnapshot();
    }, 6000);
    return () => {
      controller.abort();
      clearInterval(id);
    };
  }, [fetchMetricsSnapshot, pollingPaused]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
    activeEventSourceRef.current?.close();
    activeEventSourceRef.current = null;
    setUiError(null);
    setRunLoading(true);
    setEvents(["Launching agent pipeline..."]);
    setDiffText("");
    setSpans([]);
    try {
      const res = await fetch(`${FORGE_URL}/api/runs`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ task_id: selectedTask, mode: agentMode, retrieval_mode: retrievalMode, require_hitl: requireHitl }),
      });
      if (!res.ok) throw new Error(`Start run failed: HTTP ${res.status}`);
      const { run_id } = (await res.json()) as { run_id: string };
      if (!mountedRef.current) return;
      const es = new EventSource(`${FORGE_URL}/api/runs/${run_id}/events`);
      activeEventSourceRef.current = es;
      let streamDone = false;
      const append = (line: string) => {
        if (mountedRef.current) setEvents((prev) => [...prev.slice(-40), line]);
      };
      const closeStream = () => {
        if (activeEventSourceRef.current === es) activeEventSourceRef.current = null;
        streamDone = true;
        es.close();
      };
      es.onerror = () => {
        if (!streamDone) append("[stream_closed] SSE connection interrupted");
        closeStream();
        if (mountedRef.current) setRunLoading(false);
      };
      for (const evt of ["span_start", "span_end", "patch_applied", "approval_required", "approval_decided", "run_complete", "error"]) {
        es.addEventListener(evt, async (ev) => {
          if (evt === "error" && (!(ev instanceof MessageEvent) || typeof ev.data !== "string")) return;
          const data = safeJsonParseObject(String((ev as MessageEvent).data ?? ""));
          if (!data) {
            append(`[${evt}] (malformed JSON event)`);
            return;
          }
          const label = String(data.name || data.path || data.message || "");
          const dur = data.duration_ms ? `${String(data.duration_ms)}ms` : "";
          append(`[${evt}] ${label} ${dur}`.trimEnd());
          if (evt === "approval_required" && data.request && typeof data.request === "object") {
            if (mountedRef.current) setPendingHitl(data.request as ApprovalReq);
          }
          if (evt === "approval_decided" && mountedRef.current) setPendingHitl(null);
          if (evt === "run_complete" || evt === "error") {
            closeStream();
            if (mountedRef.current) setRunLoading(false);
            await inspectRun(run_id);
            fetch(`${FORGE_URL}/api/runs?limit=10`, { headers: apiHeaders() })
              .then((r) => (r.ok ? safeParseJson(r) : null))
              .then((items) => {
                if (mountedRef.current && Array.isArray(items)) setRuns(items as RunSummary[]);
              })
              .catch(() => {});
          }
        });
      }
    } catch (err) {
      if (mountedRef.current) {
        setRunLoading(false);
        setUiError(String(err));
      }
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
      const res = await fetch(`${FORGE_URL}/api/swebench-localize?limit=4`, { method: "POST", headers: apiHeaders() });
      if (!res.ok) throw new Error(`Localization benchmark failed: HTTP ${res.status}`);
      const data = await res.json();
      setSweLocRows(data.summaries || []);
    } catch (err) {
      setUiError(String(err));
    } finally {
      setSweLocLoading(false);
    }
  };

  const downloadSarifReport = async () => {
    setSarifLoading(true);
    setSarifStatus("");
    try {
      const res = await fetch(`${FORGE_URL}/api/audit?format=sarif`, { headers: apiHeaders() });
      if (!res.ok) {
        setSarifStatus(`SARIF endpoint unavailable on backend (HTTP ${res.status})`);
        return;
      }
      const obj = await safeParseJsonObject(res);
      if (!obj || obj.version !== "2.1.0" || !Array.isArray(obj.runs)) {
        setSarifStatus("SARIF endpoint unavailable on backend");
        return;
      }
      const firstRun = obj.runs[0] as { results?: unknown[] } | undefined;
      const resultCount = Array.isArray(firstRun?.results) ? firstRun.results.length : 0;
      triggerDownload("forge-audit.sarif", JSON.stringify(obj, null, 2), "application/sarif+json");
      setSarifStatus(`Downloaded forge-audit.sarif (${resultCount} finding(s))`);
    } catch {
      setSarifStatus("SARIF endpoint unavailable on backend");
    } finally {
      setSarifLoading(false);
    }
  };

  const decideHitl = async (approved: boolean) => {
    if (!pendingHitl) return;
    setUiError(null);
    try {
      const res = await fetch(`${FORGE_URL}/api/approvals/${pendingHitl.request_id}`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ approved, reviewer: "console-ui", comment: approved ? "Approved" : "Rejected" }),
      });
      if (!res.ok) throw new Error(`Approval submission failed: HTTP ${res.status}`);
      setPendingHitl(null);
    } catch (err) {
      setUiError(String(err));
    }
  };

  const executeRagQuery = async () => {
    ragAbortRef.current?.abort();
    const controller = new AbortController();
    ragAbortRef.current = controller;
    setUiError(null);
    setRagLoading(true);
    setCragMeta("");
    setRouteDecision(null);
    setRagStages([]);
    try {
      if (useCrag) {
        const res = await fetch(`${RAG_URL}/api/crag`, {
          method: "POST",
          headers: apiHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ query: ragQuery, top_k: 5 }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`CRAG failed: HTTP ${res.status}`);
        const data = await res.json();
        if (controller.signal.aborted || !mountedRef.current) return;
        setRagResult(data.response);
        setCragMeta(
          `CRAG sub_queries=${data.sub_queries?.length || 1} | rewrites=${data.corrective_rewrites?.length || 0} | dropped_noise=${data.dropped_noise_ids?.length || 0} | web_fallback=${data.needs_web_fallback}`
        );
        return;
      }

      let activeStrategy = ragStrategy;
      if (autoRoute) {
        const rRes = await fetch(`${RAG_URL}/api/route`, {
          method: "POST",
          headers: apiHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ query: ragQuery }),
          signal: controller.signal,
        });
        if (!rRes.ok) throw new Error(`Auto-route failed: HTTP ${rRes.status}`);
        const decision = (await rRes.json()) as RouteDecision;
        if (controller.signal.aborted || !mountedRef.current) return;
        if (typeof decision.strategy === "string" && decision.strategy) {
          activeStrategy = decision.strategy;
          setRouteDecision({
            strategy: decision.strategy,
            reason: String(decision.reason || ""),
            confidence: typeof decision.confidence === "number" ? decision.confidence : 0,
          });
        }
      }

      if (useSseStream) {
        const res = await fetch(`${RAG_URL}/api/query/stream`, {
          method: "POST",
          headers: apiHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ query: ragQuery, strategy: activeStrategy, top_k: 5, use_local_llm: useLocalLlm }),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`RAG SSE stream failed: HTTP ${res.status}`);
        const reader = res.body?.getReader();
        if (!reader) return;
        const decoder = new TextDecoder();
        let buf = "";
        const processBlock = (block: string) => {
          const dataLine = block.split("\n").find((l) => l.startsWith("data:"));
          if (!dataLine) return;
          const evt = safeJsonParseObject(dataLine.slice(5).trim());
          if (!evt || !mountedRef.current || controller.signal.aborted) return;
          if (evt.stage === "complete" && evt.response && typeof evt.response === "object") {
            setRagResult(evt.response as RagResult);
          } else if (typeof evt.stage === "string") {
            const stage = evt.stage;
            const detail = String(evt.detail ?? "");
            setRagStages((prev) => (prev.some((s) => s.startsWith(`[${stage}]`)) ? prev : [...prev, `[${stage}] ${detail}`]));
          }
        };
        while (!controller.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) {
            if (buf.trim()) processBlock(buf);
            break;
          }
          buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
          const frames = buf.split("\n\n");
          buf = frames.pop() || "";
          for (const frame of frames) processBlock(frame);
        }
        return;
      }

      const res = await fetch(`${RAG_URL}/api/query`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ query: ragQuery, strategy: activeStrategy, top_k: 5, use_local_llm: useLocalLlm }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`RAG query failed: HTTP ${res.status}`);
      const data = await res.json();
      if (!controller.signal.aborted && mountedRef.current) setRagResult(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (!controller.signal.aborted && mountedRef.current) setUiError(String(err));
    } finally {
      if (!controller.signal.aborted && mountedRef.current) setRagLoading(false);
    }
  };

  const runSciFactEval = async () => {
    setUiError(null);
    setScifactLoading(true);
    try {
      const res = await fetch(`${RAG_URL}/api/scifact-bench?corpus_limit=250&query_limit=15`, {
        method: "POST",
        headers: apiHeaders(),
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
      const res = await fetch(`${RAG_URL}/api/ingest/upload`, { method: "POST", headers: apiHeaders(), body: form });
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
      if (useOpenAiCompat) {
        const res = await fetch(`${LORA_URL}/v1/chat/completions`, {
          method: "POST",
          headers: apiHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({
            model: "lora-forge-nanollm",
            messages: [{ role: "user", content: loraPrompt }],
            max_tokens: 44,
            stream: true,
            use_cache: useKvCache,
          }),
        });
        if (!res.ok) throw new Error(`OpenAI chat SSE failed: HTTP ${res.status}`);
        const reader = res.body?.getReader();
        if (!reader) return;
        const decoder = new TextDecoder();
        let buf = "";
        let acc = "";
        while (mountedRef.current) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const ln of lines) {
            if (!ln.startsWith("data: ")) continue;
            const raw = ln.slice(6).trim();
            if (raw === "[DONE]") continue;
            const chunk = safeJsonParseObject(raw);
            const choices = Array.isArray(chunk?.choices) ? chunk.choices : [];
            const first = choices[0] as { delta?: { content?: unknown } } | undefined;
            if (typeof first?.delta?.content === "string") {
              acc += first.delta.content;
              setLoraOutput(acc);
            }
          }
        }
        setLoraOutput(`${acc}\n\n[mode=openai_sse | kv_cache=${useKvCache}]`);
        return;
      }

      const res = await fetch(`${LORA_URL}/api/generate`, {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ prompt: loraPrompt, use_cache: useKvCache }),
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

  const onlineCount = Number(health.forge) + Number(health.rag) + Number(health.lora);
  const metricsOnlineCount = promStats.filter((s) => s.online).length;
  const totalPromReqs = promStats.reduce((acc, s) => acc + s.totalReqs, 0);
  const totalAuthBlocks = promStats.reduce((acc, s) => acc + s.authBlocks, 0);
  const totalRateLimited = promStats.reduce((acc, s) => acc + s.rateLimited, 0);
  const totalPiiRedactions = promStats.reduce((acc, s) => acc + s.piiRedactions, 0);

  const exportSnapshot = useCallback(
    (format: "json" | "md") => {
      const payload = {
        generatedAt: new Date().toISOString(),
        health,
        metrics: { onlineServices: metricsOnlineCount, totalRequests: totalPromReqs, authBlocks: totalAuthBlocks, rateLimited: totalRateLimited, piiRedactions: totalPiiRedactions },
        latestRuns: runs.slice(0, 10),
        ragFaithfulness: ragResult ? ragResult.faithfulness_score : null,
        ragCitationCount: ragResult ? ragResult.citations.length : 0,
        scifactArms: scifactArms.map((a) => ({ arm_name: a.arm_name, ndcg_at_10: a.ndcg_at_10, mrr_at_10: a.mrr_at_10 })),
        loraArms: loraArms.map((a) => ({ arm_name: a.arm_name, json_valid_rate: a.json_valid_rate, decode_tokens_per_sec: a.decode_tokens_per_sec })),
      };
      if (format === "json") triggerDownload("control-plane-snapshot.json", JSON.stringify(payload, null, 2), "application/json");
      else triggerDownload("control-plane-snapshot.md", buildSnapshotMarkdown(payload), "text/markdown");
    },
    [health, loraArms, metricsOnlineCount, ragResult, runs, scifactArms, totalAuthBlocks, totalPiiRedactions, totalPromReqs, totalRateLimited]
  );

  const paletteCommands = useMemo<PaletteCommand[]>(
    () => [
      { id: "tab-agents", group: "Tab", label: "1. Forge Agent, MCTS & Tree-sitter", action: () => setTab("agents") },
      { id: "tab-rag", group: "Tab", label: "2. Contextual RAG, HyDE & SciFact", action: () => setTab("rag") },
      { id: "tab-llm", group: "Tab", label: "3. LoRA, FlashAttn & Batching", action: () => setTab("llm") },
      { id: "tab-telemetry", group: "Tab", label: "4. Prometheus & MLOps", action: () => { setTab("telemetry"); void fetchMetricsSnapshot(); } },
      { id: "tab-research", group: "Tab", label: "5. Research & Scaling Laws", action: () => setTab("research") },
      { id: "toggle-polling", group: "Action", label: pollingPaused ? "Resume live polling" : "Pause live polling", action: () => setPollingPaused((p) => !p) },
      { id: "refresh-metrics", group: "Action", label: "Refresh Prometheus /metrics", action: () => void fetchMetricsSnapshot() },
      { id: "export-json", group: "Export", label: "Download snapshot (.json)", action: () => exportSnapshot("json") },
      { id: "export-md", group: "Export", label: "Download snapshot (.md)", action: () => exportSnapshot("md") },
    ],
    [exportSnapshot, fetchMetricsSnapshot, pollingPaused]
  );

  return (
    <>
      <header className="topbar">
        <div className="brand-row">
          <div className="brand">AI Systems Control Plane &mdash; Unified Frontier Observatory</div>
          <div className="quick-actions">
            <button type="button" className="btn sec" style={{ marginTop: 0, padding: "5px 10px" }} onClick={() => setPollingPaused((p) => !p)} aria-pressed={pollingPaused}>
              {pollingPaused ? "Resume Polling" : "Pause Polling"}
            </button>
            <button type="button" className="btn sec" style={{ marginTop: 0, padding: "5px 10px" }} onClick={() => exportSnapshot("json")}>Export JSON</button>
            <button type="button" className="btn sec" style={{ marginTop: 0, padding: "5px 10px" }} onClick={() => exportSnapshot("md")}>Export MD</button>
            <button type="button" className="btn sec" style={{ marginTop: 0, padding: "5px 10px" }} onClick={() => setPaletteOpen(true)}>Commands (Ctrl+K)</button>
          </div>
        </div>
        <div className="tabs">
          <button className={`tab ${tab === "agents" ? "active" : ""}`} onClick={() => setTab("agents")}>1. Forge Agent, MCTS &amp; Tree-sitter</button>
          <button className={`tab ${tab === "rag" ? "active" : ""}`} onClick={() => setTab("rag")}>2. Contextual RAG, HyDE &amp; SciFact</button>
          <button className={`tab ${tab === "llm" ? "active" : ""}`} onClick={() => setTab("llm")}>3. LoRA, FlashAttn &amp; Batching</button>
          <button className={`tab ${tab === "telemetry" ? "active" : ""}`} onClick={() => { setTab("telemetry"); void fetchMetricsSnapshot(); }}>4. Prometheus &amp; MLOps</button>
          <button className={`tab ${tab === "research" ? "active" : ""}`} onClick={() => setTab("research")}>5. Research &amp; Scaling Laws</button>
        </div>
      </header>

      <main className="container">
        {uiError && (
          <div className="error-banner" role="alert">
            <span>{uiError}</span>
            <button className="btn sec" style={{ marginTop: 0, padding: "4px 10px" }} onClick={() => setUiError(null)}>Dismiss</button>
          </div>
        )}
        <div className="status-bar">
          <span className={`pill ${health.forge ? "online" : ""}`}>forge-agent (:8000): {health.forge ? "ONLINE" : "OFFLINE"}</span>
          <span className={`pill ${health.rag ? "online" : ""}`}>rag-bench (:8001): {health.rag ? "ONLINE" : "OFFLINE"}</span>
          <span className={`pill ${health.lora ? "online" : ""}`}>lora-forge (:8002): {health.lora ? "ONLINE" : "OFFLINE"}</span>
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
            <div className="kpi-value">{metricsOnlineCount > 0 ? `${totalAuthBlocks + totalRateLimited} blocked` : "Auth + RateLimit"}</div>
            <div className="kpi-sub">
              {metricsOnlineCount > 0 ? `401: ${totalAuthBlocks} · 429: ${totalRateLimited} · PII: ${totalPiiRedactions}` : "Connect /metrics for live counts"}
            </div>
          </div>
        </div>

        {tab === "agents" && (
          <AgentsTab
            health={health} tasks={tasks} selectedTask={selectedTask} setSelectedTask={setSelectedTask}
            agentMode={agentMode} setAgentMode={setAgentMode} retrievalMode={retrievalMode} setRetrievalMode={setRetrievalMode}
            requireHitl={requireHitl} setRequireHitl={setRequireHitl} runs={runs} runLoading={runLoading}
            events={events} spans={spans} diffText={diffText} pendingHitl={pendingHitl} polyglotMap={polyglotMap}
            sweTasks={sweTasks} sweTasksLoading={sweTasksLoading} sweLocRows={sweLocRows} sweLocLoading={sweLocLoading}
            sarifStatus={sarifStatus} sarifLoading={sarifLoading} launchAgentRun={launchAgentRun}
            loadSweBenchLite={loadSweBenchLite} runSweBenchLocalization={runSweBenchLocalization}
            downloadSarifReport={downloadSarifReport} decideHitl={decideHitl} inspectRun={inspectRun}
          />
        )}
        {tab === "rag" && (
          <RagTab
            health={health} ragQuery={ragQuery} setRagQuery={setRagQuery} ragStrategy={ragStrategy} setRagStrategy={setRagStrategy}
            useCrag={useCrag} setUseCrag={setUseCrag} autoRoute={autoRoute} setAutoRoute={setAutoRoute}
            routeDecision={routeDecision} useLocalLlm={useLocalLlm} setUseLocalLlm={setUseLocalLlm}
            useSseStream={useSseStream} setUseSseStream={setUseSseStream} ragLoading={ragLoading} ragStages={ragStages}
            ragResult={ragResult} cragMeta={cragMeta} uploadStatus={uploadStatus} scifactArms={scifactArms}
            scifactLoading={scifactLoading} executeRagQuery={executeRagQuery} runSciFactEval={runSciFactEval}
            handleFileUpload={handleFileUpload}
          />
        )}
        {tab === "llm" && (
          <LlmTab
            health={health} loraPrompt={loraPrompt} setLoraPrompt={setLoraPrompt} useKvCache={useKvCache} setUseKvCache={setUseKvCache}
            useOpenAiCompat={useOpenAiCompat} setUseOpenAiCompat={setUseOpenAiCompat} loraLoading={loraLoading}
            internalsLoading={internalsLoading} loraOutput={loraOutput} loraArms={loraArms} internalsBench={internalsBench}
            generateLora={generateLora} runInternalsBench={runInternalsBench}
          />
        )}
        {tab === "telemetry" && <TelemetryTab promStats={promStats} fetchMetricsSnapshot={fetchMetricsSnapshot} />}
        {tab === "research" && (
          <ErrorBoundary label="Research & Scaling Laws">
            <ResearchTab forgeUrl={FORGE_URL} ragUrl={RAG_URL} loraUrl={LORA_URL} />
          </ErrorBoundary>
        )}
      </main>
      <footer className="app-footer">
        <span>Built by <a href="https://github.com/varunvs7692" target="_blank" rel="noreferrer">Varun Sahu</a> · Apache-2.0</span>
        <nav className="footer-links" aria-label="Upstream repositories">
          <a href="https://github.com/varunvs7692/ai-systems-console" target="_blank" rel="noreferrer">Console</a>
          <a href="https://github.com/varunvs7692/forge-agent" target="_blank" rel="noreferrer">forge-agent</a>
          <a href="https://github.com/varunvs7692/rag-bench" target="_blank" rel="noreferrer">rag-bench</a>
          <a href="https://github.com/varunvs7692/lora-forge" target="_blank" rel="noreferrer">lora-forge</a>
        </nav>
      </footer>
      <CommandPalette open={paletteOpen} commands={paletteCommands} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
