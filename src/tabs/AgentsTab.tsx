import type {
  ApprovalReq,
  HealthState,
  PolyglotMapData,
  RunSummary,
  SpanItem,
  SweBenchRow,
  SweLocRow,
  TaskItem,
} from "../types";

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

export interface AgentsTabProps {
  health: HealthState;
  tasks: TaskItem[];
  selectedTask: string;
  setSelectedTask: (v: string) => void;
  agentMode: string;
  setAgentMode: (v: string) => void;
  retrievalMode: string;
  setRetrievalMode: (v: string) => void;
  requireHitl: boolean;
  setRequireHitl: (v: boolean) => void;
  runs: RunSummary[];
  runLoading: boolean;
  events: string[];
  spans: SpanItem[];
  diffText: string;
  pendingHitl: ApprovalReq | null;
  polyglotMap: PolyglotMapData | null;
  sweTasks: SweBenchRow[];
  sweTasksLoading: boolean;
  sweLocRows: SweLocRow[];
  sweLocLoading: boolean;
  sarifStatus: string;
  sarifLoading: boolean;
  launchAgentRun: () => Promise<void>;
  loadSweBenchLite: () => Promise<void>;
  runSweBenchLocalization: () => Promise<void>;
  downloadSarifReport: () => Promise<void>;
  decideHitl: (approved: boolean) => Promise<void>;
  inspectRun: (runId: string) => Promise<void>;
}

export function AgentsTab({
  health,
  tasks,
  selectedTask,
  setSelectedTask,
  agentMode,
  setAgentMode,
  retrievalMode,
  setRetrievalMode,
  requireHitl,
  setRequireHitl,
  runs,
  runLoading,
  events,
  spans,
  diffText,
  pendingHitl,
  polyglotMap,
  sweTasks,
  sweTasksLoading,
  sweLocRows,
  sweLocLoading,
  sarifStatus,
  sarifLoading,
  launchAgentRun,
  loadSweBenchLite,
  runSweBenchLocalization,
  downloadSarifReport,
  decideHitl,
  inspectRun,
}: AgentsTabProps) {
  const maxSpanMs = Math.max(1, ...spans.map((s) => s.duration_ms || 0));
  const maxPr = Math.max(0.01, ...(polyglotMap?.top_pagerank.map((x) => x.score) || [0.01]));

  return (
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
          <button className="btn sec" onClick={downloadSarifReport} disabled={!health.forge || sarifLoading}>
            {sarifLoading ? "Exporting SARIF..." : "Download Audit SARIF"}
          </button>
          {sarifStatus && (
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>{sarifStatus}</div>
          )}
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
  );
}
