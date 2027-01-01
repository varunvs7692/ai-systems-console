import type { HealthState, RagResult, RouteDecision, SciFactArm } from "../types";

export interface RagTabProps {
  health: HealthState;
  ragQuery: string;
  setRagQuery: (v: string) => void;
  ragStrategy: string;
  setRagStrategy: (v: string) => void;
  useCrag: boolean;
  setUseCrag: (v: boolean) => void;
  autoRoute: boolean;
  setAutoRoute: (v: boolean) => void;
  routeDecision: RouteDecision | null;
  useLocalLlm: boolean;
  setUseLocalLlm: (v: boolean) => void;
  useSseStream: boolean;
  setUseSseStream: (v: boolean) => void;
  ragLoading: boolean;
  ragStages: string[];
  ragResult: RagResult | null;
  cragMeta: string;
  uploadStatus: string;
  scifactArms: SciFactArm[];
  scifactLoading: boolean;
  executeRagQuery: () => Promise<void>;
  runSciFactEval: () => Promise<void>;
  handleFileUpload: (file: File | null) => Promise<void>;
}

export function RagTab({
  health,
  ragQuery,
  setRagQuery,
  ragStrategy,
  setRagStrategy,
  useCrag,
  setUseCrag,
  autoRoute,
  setAutoRoute,
  routeDecision,
  useLocalLlm,
  setUseLocalLlm,
  useSseStream,
  setUseSseStream,
  ragLoading,
  ragStages,
  ragResult,
  cragMeta,
  uploadStatus,
  scifactArms,
  scifactLoading,
  executeRagQuery,
  runSciFactEval,
  handleFileUpload,
}: RagTabProps) {
  return (
    <div className="grid">
      <div>
        <div className="card">
          <h3>Query &amp; Retrieval Strategy</h3>
          <label>Question (PII Scrubbed Automatically)</label>
          <textarea rows={3} value={ragQuery} onChange={(e) => setRagQuery(e.target.value)} />
          <label>Strategy</label>
          <select value={ragStrategy} onChange={(e) => setRagStrategy(e.target.value)} disabled={useCrag || autoRoute}>
            <option value="contextual_hyde_crossencoder">Contextual HyDE + MS-MARCO CrossEncoder</option>
            <option value="neural_colbert_maxsim">Neural ColBERT MaxSim (BGE Tokens)</option>
            <option value="neural_bge_crossencoder">Neural BGE + MS-MARCO CrossEncoder</option>
            <option value="graph_hybrid_rrf">GraphRAG + Hybrid RRF</option>
            <option value="colbert_maxsim">ColBERT Late-Interaction MaxSim</option>
            <option value="hybrid_rrf_rerank">Hybrid RRF + MMR Rerank</option>
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={autoRoute} onChange={(e) => setAutoRoute(e.target.checked)} disabled={useCrag} />
            Auto-Route Query (/api/route)
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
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
          {routeDecision && (
            <p style={{ fontSize: 12, color: "var(--ok)" }}>
              Auto-Route: <code>{routeDecision.strategy}</code> (confidence={routeDecision.confidence.toFixed(2)}) &mdash; {routeDecision.reason}
            </p>
          )}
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
  );
}
