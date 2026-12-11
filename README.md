# AI Systems Control Plane (`web-console`)

Unified **React 19 + TypeScript + Vite** frontend connecting to all three backend microservices (`forge-agent` on `:8000`, `rag-bench` on `:8001`, `lora-forge` on `:8002`):
- **Forge Agent & OTel Tab:** Launch `Multi-Agent`, `Best-of-N Swarm`, or `Single-Agent` runs, watch live SSE spans, approve/reject pending HITL diffs, and inspect OpenTelemetry latency bars & unified diffs.
- **GraphRAG & CRAG Tab:** Switch between `GraphRAG`, `ColBERT MaxSim`, `Neural BGE + MS-MARCO CrossEncoder`, and `CRAG Multi-Hop Decomposition`; upload `.pdf` / `.png` / `.md` multimodal files; inspect per-claim faithfulness & semantic cache hits.
- **LoRA & LLM Internals Tab:** Run live inference with `use_cache` toggle and inspect LoRA forgetting & INT8 ablation metrics.

## Quickstart

```bash
npm install
npm run build   # Verified: tsc -b && vite build (29 modules)
npm run dev     # Serves UI on http://127.0.0.1:3000
```
