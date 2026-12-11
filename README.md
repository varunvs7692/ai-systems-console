# AI Systems Control Plane (`web-console`)

Unified **React 19 + TypeScript + Vite** frontend connecting to all three backend microservices (`forge-agent` on `:8000`, `rag-bench` on `:8001`, `lora-forge` on `:8002`):
- **Forge Agent, MCTS & Tree-sitter Tab:** Launch `MCTS UCB1 Tree Search + Reflexion`, `Multi-Agent`, `Best-of-N Swarm`, or `Single-Agent` runs across `Hybrid RRF` or `BGE + MS-MARCO` neural code retrieval, inspect live SSE spans, Tree-sitter + NetworkX PageRank RepoMap, and live `princeton-nlp/SWE-bench_Lite` instances.
- **Contextual RAG, HyDE & SciFact Tab:** Switch between `Contextual HyDE + MS-MARCO CrossEncoder`, `GraphRAG`, `ColBERT MaxSim`, and `CRAG Multi-Hop Decomposition`; toggle local `SmolLM2-135M` + NLI claim entailment judge; stream live SSE pipeline stages (`/api/query/stream`); upload `.pdf` / `.png` / `.md` multimodal files; and run live `BeIR/SciFact` benchmarks.
- **LoRA, FlashAttn & Batching Tab:** Run live inference with `use_cache` toggle, inspect LoRA/INT8 ablation metrics, and trigger live FlashAttention-2 + Continuous Batching Prefix-Cache benchmarks (`/api/internals-bench`).

## Quickstart

```bash
npm install
npm run build   # Verified: tsc -b && vite build (29 modules)
npm run dev     # Serves UI on http://127.0.0.1:3000
```
