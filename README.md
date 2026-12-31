# AI Systems Control Plane (`web-console`)

[![CI](https://github.com/varunvs7692/ai-systems-console/actions/workflows/ci.yml/badge.svg)](https://github.com/varunvs7692/ai-systems-console/actions/workflows/ci.yml)

Unified **React 19 + TypeScript + Vite** observatory frontend (5 tabs total) connecting to all three backend microservices (`forge-agent` on `:8000`, `rag-bench` on `:8001`, `lora-forge` on `:8002`) via `/proxy/forge`, `/proxy/rag`, and `/proxy/lora` routes. No API keys are bundled in client JS. In local Vite dev/preview, [`vite.config.ts`](vite.config.ts) injects optional server-side `BACKEND_API_KEY` / per-service `*_API_KEY` bearer headers; [`nginx.conf`](nginx.conf) adds security headers and SSE proxy settings **without** statically injecting upstream bearer tokens, and [`vercel.json`](vercel.json) defines only a static SPA fallback rewrite (no `/proxy/*` routes or auth injection).

![Forge Agent OTel Waterfall & Syntax Diff Console](docs/screenshots/tab_agents.png)

- **1. Forge Agent, MCTS & Tree-sitter Tab:** Launch `MCTS UCB1 Tree Search + Reflexion`, `Multi-Agent`, `Best-of-N Swarm`, or `Single-Agent` runs across `Hybrid RRF` or `BGE + MS-MARCO` neural code retrieval, inspect live SSE spans, syntax-highlighted `+`/`-`/`@@` diffs, Tree-sitter + NetworkX PageRank horizontal bar chart, live `princeton-nlp/SWE-bench_Lite` instances, and real cloned GitHub repo localization metrics.
- **2. Contextual RAG, HyDE & SciFact Tab:** Switch between `Contextual HyDE + MS-MARCO CrossEncoder`, `Neural ColBERT MaxSim (BGE Tokens)`, `GraphRAG`, and `CRAG Multi-Hop Decomposition`; toggle local `SmolLM2-135M` + NLI claim entailment judge with automatic PII redaction; stream live SSE pipeline stages (`/api/query/stream`); upload `.pdf` / `.png` / `.md` multimodal files; and run live `BeIR/SciFact` benchmarks.
- **3. LoRA, FlashAttn & Batching Tab:** Run live inference with `use_cache` toggle, inspect LoRA/INT8 ablation charts, and trigger live FlashAttention-2 + Continuous Batching Prefix-Cache benchmarks (`/api/internals-bench`).
- **4. Prometheus & MLOps Telemetry Tab:** Scrapes real `/metrics` OpenMetrics exposition from all three microservices (`http_requests_total`, latency histograms, `pii_redactions_total`, `401` auth & `429` rate-limit blocks).
- **5. Research & Scaling Laws Tab ([`ResearchTab.tsx`](src/ResearchTab.tsx)):** Pulls `/api/research/summary` across `forge-agent`, `rag-bench`, and `lora-forge` (falling back cleanly to the v2 recorded empirical suite) with inline SVG visualizations for the **2-Stage Diff-Hunk Flywheel (`Base -> SFT -> Execution-DPO`)**, **Live `gemini-3.5-flash-lite` Single vs Multi-Agent lift (`75.0% -> 100.0%`)**, **1,000-Resample Paired Bootstrap 95% CIs (`SciFact 5,183 × 300`, `Live Gemini HyDE`)**, **Pretraining Power-Law $L(C)$ (`α=-0.8255, R²=0.8749`)**, and **`FP32 / INT8 / 4-bit NF4` Precision Pareto**. See [`RESEARCH_REPORT.md`](RESEARCH_REPORT.md).

### Live Browser Screenshots (Tabs 2–4; Tab 1 Above, 5 Tabs Total)

*Note: Tab 5 (`Research & Scaling Laws`) has no static screenshot yet; it renders live `/api/research/summary` data or falls back to the recorded v2 empirical snapshot when backends are offline.*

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
npm run build      # Verified: tsc -b && vite build (30 modules)
npm run test:e2e   # Playwright Edge/Chromium UI test covering all 5 tabs
npm run dev        # Serves UI on http://127.0.0.1:3000
```

## What This Proves / What This Does NOT Prove

| What Is Proven (Verified Locally) | What Is NOT Proven Here |
|---|---|
| Live React UI, SSE streaming traces, HITL approvals, error states, Research Observatory metrics (with recorded v2 fallback when backends are offline), and `/metrics` OpenMetrics scraping across all 5 tabs (no `VITE_API_KEY` or hardcoded secrets in `src/`). | Upstream bearer-token injection in [`nginx.conf`](nginx.conf) (static proxy only — requires private network isolation or startup `envsubst`/secret templating) or [`vercel.json`](vercel.json) (SPA rewrite only, no `/proxy/*` routes). |
| TypeScript typecheck (`npx tsc --noEmit`), Vite production build (`npm run build`), and `nginx.conf` security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, `server_tokens off`). | Multi-replica Kubernetes HPA autoscaling, live Docker Compose Prometheus/Grafana containers, or hosted Vercel/Render cloud deploys (`Docker Desktop` daemon was offline on this host). |

## Attribution, Citation & License

Built and maintained by **Varun Sahu** ([@varunvs7692](https://github.com/varunvs7692)). Licensed under the **[Apache License, Version 2.0](LICENSE)** (see [`NOTICE`](NOTICE) and [`CITATION.cff`](CITATION.cff); earlier releases `<= v0.3.0` were distributed under MIT, and `>= v0.3.1` are licensed under Apache-2.0).

If AI Systems Console helps your observability setup or demos, please keep attribution intact and feel free to embed this optional badge:

```markdown
[![UI: AI Systems Console](https://img.shields.io/badge/UI-AI%20Systems%20Console-38bdf8)](https://github.com/varunvs7692/ai-systems-console)
```

```bibtex
@software{sahu2026aisystemsconsole,
  author  = {Sahu, Varun},
  title   = {AI Systems Console},
  year    = {2026--2027},
  version = {0.3.1},
  url     = {https://github.com/varunvs7692/ai-systems-console}
}
```

Contributions are welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), and [`SECURITY.md`](SECURITY.md).
