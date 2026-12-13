# Closed-Loop Systems Research Report: Agent Scaling, Contrastive RAG & Trajectory Distillation

See full cross-repository experiment tables and negative findings in [`RESEARCH_REPORT.md`](../RESEARCH_REPORT.md) (mirrored here for standalone repo browsing).

## Measured Cross-Repo Highlights

- **Closed-Loop Data Flywheel (`forge-agent -> lora-forge`):** `8/8` passing train trajectories distilled via custom `LoRALinear` (`r=4`, `0.343%` params) into `SmolLM2-135M-Instruct` reduced held-out unseen completion NLL `0.6924 -> 0.4694` (`-20.0%` perplexity `2.0 -> 1.6`) and raised file localization `0% -> 25%` across `task_09..task_12`, while `pytest pass@1` remained `0% -> 0%` at `N=8` full-module JSON targets.
- **Test-Time Compute Scaling & Zero-Exec Verifier (`forge-agent`):** MCTS UCB1 reached `100%` (`12/12`) at `3,375.5` mean tokens vs `9,525.8` for Best-of-N (`2.82x` lower compute); `SmolLM2-135M` raw stochastic sampling (`temp=0.75`) scored `6.25%` format-valid / `0.0% pass@4`; `LearnedPatchVerifier` scored `0.9926` ROC-AUC & `100%` Top-1 zero-exec selection on unseen tasks (`50%` random).
- **BM25 Hard-Negative InfoNCE + Multi-BEIR (`rag-bench`):** `128` disjoint `SciFact train.tsv` triples (loss `1.457 -> 0.9898`, `165.45s` CPU) lifted unseen `SciFact test.tsv` `nDCG@10` from `0.7642 -> 0.7757` (`MRR@10 +0.0162`) and transferred zero-shot to unseen `NFCorpus` (`0.4644 -> 0.4755`, outperforming `0.4222` MS-MARCO fusion at `51.8x` lower latency).
- **Pure-RL vs SFT-Assisted GRPO + Unified Serving (`lora-forge`):** `SFT-Assisted GRPO` reached `0.85` reward (`100%` valid JSON) while `Pure RL` collapsed to `0.0 / 0.0%`; `NanoLLM` GQA (`8Q/2KV`) + `PagedKVCache` + Continuous Batching achieved `4.0x` KV reduction, `16.0x` paged savings, and `55.71%` padding eliminated.
