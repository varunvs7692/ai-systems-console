# AI Systems Control Plane (`web-console`)

Unified **React 19 + TypeScript + Vite** observatory frontend connecting to all three backend microservices (`forge-agent` on `:8000`, `rag-bench` on `:8001`, `lora-forge` on `:8002`) via server-side `/proxy/forge`, `/proxy/rag`, and `/proxy/lora` proxies in [`vite.config.ts`](vite.config.ts) & [`nginx.conf`](nginx.conf) (no API keys in browser JS bundles; optional `BACKEND_API_KEY` / per-service `*_API_KEY` stays strictly server-side). Deployable on Vercel via [`vercel.json`](vercel.json):

![Forge Agent OTel Waterfall & Syntax Diff Console](docs/screenshots/tab_agents.png)

- **1. Forge Agent, MCTS & Tree-sitter Tab:** Launch `MCTS UCB1 Tree Search + Reflexion`, `Multi-Agent`, `Best-of-N Swarm`, or `Single-Agent` runs across `Hybrid RRF` or `BGE + MS-MARCO` neural code retrieval, inspect live SSE spans, syntax-highlighted `+`/`-`/`@@` diffs, Tree-sitter + NetworkX PageRank horizontal bar chart, live `princeton-nlp/SWE-bench_Lite` instances, and real cloned GitHub repo localization metrics.
- **2. Contextual RAG, HyDE & SciFact Tab:** Switch between `Contextual HyDE + MS-MARCO CrossEncoder`, `Neural ColBERT MaxSim (BGE Tokens)`, `GraphRAG`, and `CRAG Multi-Hop Decomposition`; toggle local `SmolLM2-135M` + NLI claim entailment judge with automatic PII redaction; stream live SSE pipeline stages (`/api/query/stream`); upload `.pdf` / `.png` / `.md` multimodal files; and run live `BeIR/SciFact` benchmarks.
- **3. LoRA, FlashAttn & Batching Tab:** Run live inference with `use_cache` toggle, inspect LoRA/INT8 ablation charts, and trigger live FlashAttention-2 + Continuous Batching Prefix-Cache benchmarks (`/api/internals-bench`).
- **4. Prometheus & MLOps Telemetry Tab:** Scrapes real `/metrics` OpenMetrics exposition from all three microservices (`http_requests_total`, latency histograms, `pii_redactions_total`, `401` auth & `429` rate-limit blocks).
- **5. Research & Scaling Laws Tab ([`ResearchTab.tsx`](src/ResearchTab.tsx)):** Pulls `/api/research/summary` across `forge-agent`, `rag-bench`, and `lora-forge` (falling back cleanly to the v2 recorded empirical suite) with inline SVG visualizations for the **2-Stage Diff-Hunk Flywheel (`Base -> SFT -> Execution-DPO`)**, **Live `gemini-3.5-flash-lite` Single vs Multi-Agent lift (`75.0% -> 100.0%`)**, **1,000-Resample Paired Bootstrap 95% CIs (`SciFact 5,183 × 300`, `Live Gemini HyDE`)**, **Pretraining Power-Law $L(C)$ (`α=-0.8255, R²=0.8749`)**, and **`FP32 / INT8 / 4-bit NF4` Precision Pareto**. See [`RESEARCH_REPORT.md`](RESEARCH_REPORT.md).

### Live Browser Screenshots Across All 4 Observatory Tabs

| Contextual RAG + Faithfulness | LoRA + FlashAttention-2 + Batching | Prometheus `/metrics` & MLOps |
|---|---|---|
| ![RAG Console](docs/screenshots/tab_rag.png) | ![LLM Console](docs/screenshots/tab_llm.png) | ![Prometheus Telemetry Console](docs/screenshots/tab_telemetry.png) |

## Production Deployment & Observability Blueprints

- **Vercel SPA Config:** [`vercel.json`](vercel.json)
- **Kubernetes & HPA Manifests:** [`infra/k8s/ai-stack.yaml`](infra/k8s/ai-stack.yaml)
- **Prometheus Scrape Config:** [`infra/prometheus/prometheus.yml`](infra/prometheus/prometheus.yml)
- **Grafana MLOps Dashboard:** [`infra/grafana/ai-systems-dashboard.json`](infra/grafana/ai-systems-dashboard.json)

## Quickstart & E2E Tests

```bash
npm install
npm run build      # Verified: tsc -b && vite build (29 modules)
npm run test:e2e   # Verified: Playwright Edge/Chromium UI test across all 4 tabs
npm run dev        # Serves UI on http://127.0.0.1:3000
```

## What This Proves / What This Does NOT Prove

| What Is Proven (Verified Locally) | What Is NOT Proven Here |
|---|---|
| Live React UI, SSE streaming traces, HITL approvals, error states, Research Observatory metrics, and `/metrics` OpenMetrics scraping across all 5 tabs (`npm run test:e2e` passing with `0` console errors) with server-side proxy auth isolation. | Multi-replica Kubernetes HPA autoscaling, live Docker Compose Prometheus/Grafana containers, or hosted Vercel/Render cloud deploys (`Docker Desktop` daemon was offline on this host; validated config via `docker compose config --quiet`). |
