# Closed-Loop Systems Research Report: Agent Scaling, Contrastive RAG & Trajectory Distillation

**Repositories:** [`forge-agent`](https://github.com/varunvs7692/forge-agent) · [`rag-bench`](https://github.com/varunvs7692/rag-bench) · [`lora-forge`](https://github.com/varunvs7692/lora-forge) · [`ai-systems-console`](https://github.com/varunvs7692/ai-systems-console)  
**Compute Environment:** Local CPU execution (Windows 11, 7.8 GB RAM, Python 3.11, PyTorch CPU); no external cloud LLM API credits assumed for offline evaluations.

---

## Executive Summary & Key Empirical Claims

Rather than treating an agent runner, a RAG retriever, and a fine-tuning framework as disconnected demos, this suite connects them into an empirically benchmarked **Closed-Loop Data Flywheel** with strict train/test task isolation, zero-leakage validation, and honest negative findings:

1. **Test-Time Compute Scaling & Zero-Execution Verification (`forge-agent`):**
   - Multi-agent critic repair lifts `forge-bench-v1` solve rate from **`58.33%` (Single-Agent ReAct)** to **`100.0%` (`12/12`)**, while **MCTS UCB1 Tree Search** achieves **`100.0%` at `3,375.5` mean tokens** vs **`9,525.8` mean tokens** for Best-of-N (`2.82×` lower compute via early termination).
   - Under true stochastic neural decoding (**`HuggingFaceTB/SmolLM2-135M-Instruct`**, `temp=0.75`, 4 rollouts × 4 tasks = 16 samples), raw un-tuned SLMs fail **`93.75%` of patch-format checks (`0.0%` AST valid, `0.0% pass@4`)** — empirically motivating trajectory distillation.
   - A **Zero-Execution Learned Patch Verifier** trained strictly on disjoint `task_01..task_08` static AST/diff features generalizes to unseen `task_09..task_12` at **`0.9926` ROC-AUC**, selecting passing patches **`100.0%` (4/4) Top-1 without running `pytest`** (`50.0%` random baseline).
2. **BM25 Hard-Negative InfoNCE Contrastive Fine-Tuning & OOD BEIR Transfer (`rag-bench`):**
   - Fine-tuning only top transformer blocks (`3.70M / 33.36M = 11.08%` params) of **`BAAI/bge-small-en-v1.5`** on **`128` BM25 hard-negative triples** strictly mined from `mteb/scifact` `qrels/train.tsv` (loss `1.457 -> 0.9898`, `165.45s` CPU) improves unseen `qrels/test.tsv` (`80` queries × `1,000` docs) **`nDCG@10` from `0.7642 -> 0.7757` (`+0.0115`)** and **`MRR@10` from `0.7375 -> 0.7537` (`+0.0162`)**.
   - Crucially, **zero-shot cross-domain transfer to unseen `BeIR/NFCorpus`** (`1,047` nutrition/medical docs × `50` queries) **also improves `nDCG@10` from `0.4644 -> 0.4755` (`+0.0111`)** at `32.48 ms` p50, outperforming heavyweight `MS-MARCO CrossEncoder` fusion (`0.4222` nDCG@10 at `1681.47 ms` — **`51.8×` faster and `+0.0533` higher nDCG@10**).
3. **Closed-Loop Data Flywheel & Pure-RL GRPO Collapse (`forge-agent -> lora-forge`):**
   - Exporting **`8/8`** rejection-sampled passing trajectories (`train`) and distilling via custom **`LoRALinear` (`r=4`, `0.343%` trainable params = `460,800 / 134.52M`)** drops held-out completion NLL on strictly unseen `task_09..task_12` from **`0.6924 -> 0.4694` (`-20.0%` perplexity `2.00 -> 1.60`)** and raises target file localization from **`0.0% -> 25.0%`** while exposing **`0.0% -> 0.0%` unseen `pytest pass@1`** due to `N=8` corpus scale and `230`-token JSON string truncation.
   - Comparing **`Pure On-Policy RL GRPO`** (zero rollout seeding, zero SFT loss) against **`SFT-Assisted GRPO`** confirms why cold-start SFT is essential for small SLMs: `SFT-Assisted` climbs **`0.0 -> 0.85` reward (`100%` valid JSON)** in 8 steps, while `Pure RL` collapses at **`0.0 -> 0.0` (`mean_kl = 0.0`)** from zero within-group reward variance.

---

## 1. Closed-Loop Data Flywheel (`forge-agent -> lora-forge`)

**Pipeline:**
`forge-agent (forge-bench-v1, task_01..08 resolved trajectories)` $\rightarrow$ `Rejection Sampling JSONL` $\rightarrow$ `lora-forge LoRALinear SFT (masking prompt tokens)` $\rightarrow$ `Unseen Held-Out Eval (task_09..12)`

**Strict Zero-Leakage Guarantee:** `load_flywheel_records()` enforces `train_task_ids.isdisjoint(eval_task_ids)` (`task_01..task_08` vs `task_09..task_12`). Training ran 5 epochs (`78.56s` CPU), dropping training NLL from `0.5746 -> 0.2221`.

| Unseen Held-Out Metric (`task_09..task_12`) | Base `SmolLM2-135M-Instruct` | Flywheel `LoRALinear` (`r=4`) | Measured Delta |
|---|---:|---:|---:|
| **Mean Held-Out Completion NLL** | `0.6924` | **`0.4694`** | **`-0.2230` (`-32.2%`)** |
| **Held-Out Completion Perplexity** | `2.00` | **`1.60`** | **`-20.0%`** |
| **Target Buggy File Localization** | `0.0%` (`0/4`) | **`25.0%` (`1/4`)** | **`+25.0%`** |
| Strict Valid Patch JSON Rate | `25.0%` (`1/4`) | `25.0%` (`1/4`) | `0.0%` |
| Extracted Python AST Valid Rate | `25.0%` (`1/4`) | `0.0%` (`0/4`) | `-25.0%` |
| End-to-End Sandbox `pytest pass@1` | `0.0%` (`0/4`) | `0.0%` (`0/4`) | `0.0%` |
| Mean Inference Latency | `12,645.1 ms` | `11,734.5 ms` | `-910.6 ms` |

**Per-Task Unseen NLL Drop (`4/4` monotonic):** `task_09_dag_topo` (`0.5724 -> 0.2351`), `task_10_json_patch` (`0.8292 -> 0.6186`, valid JSON & exact file match), `task_11_chunk_splitter` (`0.8936 -> 0.6838`), `task_12_circuit_breaker` (`0.4745 -> 0.3401`).

**Honest Negative Finding — Why Unseen `pass@1` Stayed `0%`:**  
At `N=8` full-module JSON targets (`{"file": ..., "patched_code": "..."}`), `460K` LoRA parameters lower sequence perplexity across every unseen repo (`-20%` PPL) and shift lexical file priors, but hit two concrete bottlenecks: (1) escaping full multi-line Python files inside JSON exhausts `max_new_tokens=230` before closing `"}`, and (2) zero-shot semantic repair on novel algorithms requires compact **diff-hunk outputs (`search/replace`)** and $10\times$–$50\times$ more verified trajectories.

---

## 2. Test-Time Compute Scaling, Memory & Zero-Exec Verifier (`forge-agent`)

### 2.1 Architectural & Neural Compute Scaling (`forge research-scaling`)

| Architecture / Model Arm | Budget | Resolved | Pass Rate | Mean Tokens | Mean Cost | p50 Latency |
|---|---|---:|---:|---:|---:|---:|
| Single-Agent ReAct (`grep`) | `k=1` | `7/12` | `58.33%` | `3,054.3` | `$0.000547` | `4,339.35 ms` |
| Multi-Agent Pipeline (`hybrid_rrf` + Critic) | `k=1` | `12/12` | `100.0%` | `3,376.0` | `$0.000628` | `7,891.02 ms` |
| Best-of-N Swarm | `N=3` | `12/12` | `100.0%` | `9,525.8` | `$0.001784` | `10,261.72 ms` |
| MCTS UCB1 Tree Search | `R=4` | `12/12` | `100.0%` | `3,375.5` | `$0.000628` | `10,793.58 ms` |

Under genuine stochastic sampling on cached **`SmolLM2-135M-Instruct`** (`temperature=0.75`, `N=4` samples × `4` tasks = `16` rollouts): `neural_format_valid_rate = 6.25%` (`1/16`), `neural_ast_valid_rate = 0.0%`, unbiased **`pass@1 = 0.0%` (`216.2` tok)**, **`pass@2 = 0.0%` (`432.5` tok)**, **`pass@4 = 0.0%` (`865.0` tok)**.

### 2.1b Live Frontier Model Evaluation (`gemini-3.5-flash-lite`, 12 Tasks × 3 Seeds = 36 Runs)

Using real multi-turn tool calling (`Single-Agent ReAct + Hybrid RRF`, `max_steps=6`, `temp=0.2`, preserving Gemini `thought_signature`) via Google AI Studio free tier (`$0.00` bill):
- **3-Seed Pass@1:** **`28/36` (`77.8%`)** — Seed 42: `9/12` (`75.0%`), Seed 43: `10/12` (`83.3%`), Seed 44: `9/12` (`75.0%`)
- **Efficiency & Errors:** `7,133.6` mean tokens, `$0.000851` modeled cost/task, `25,537.14 ms` p50 latency, `test_failure: 8/36 (22.2%)`, `provider_error: 0`, `syntax_error: 0` (`task_08_currency_ledger` & `task_11_chunk_splitter` `0/3`; `8/12` tasks `3/3`).

### 2.2 Zero-Execution Learned Patch Verifier (`forge verifier-eval`)

Trains a `StandardScaler` + `LogisticRegression` binary ranker on 10 static zero-execution features (`ast.parse`, diff sizes, issue identifier overlap, AST complexity delta, `inspect_patch_safety` risk, defensive guard tokens) strictly partitioned by task ID (`48` candidates from `task_01..task_08` vs `24` unseen candidates from `task_09..task_12`):

- **Held-out ROC-AUC:** **`0.9926`** · **Accuracy:** `91.67%` · **Precision:** `0.8889` · **Recall:** `0.8889` · **F1:** `0.8889`
- **Zero-Execution Best-of-N Selection (`pass@1` without `pytest`):** **`100.0%` (`4/4`)** vs **`50.0%` (`2/4`)** Random Baseline (`Oracle = 100.0%`).

### 2.3 Persistent Cross-Run Reflexion Memory (`forge memory-eval` — Negative Efficiency Finding)

Pairing SQLite + TF-IDF cosine retrieval across all 12 tasks (`exclude_task_id` enforced to block self-leakage):
- `memory_off_pass_rate = 100.0%` (`3,375.9` tokens) $\rightarrow$ `memory_on_pass_rate = 100.0%` (`3,838.5` tokens)
- **Measured overhead:** **`+462.6` tokens/task (`+13.7%`)** for **`0.0%` solve-rate gain** at mean cosine similarity `0.0436` across unrelated tasks — proving that unconditional episodic memory injection wastes context tokens unless gated by similarity or failure retry.

---

## 3. Contrastive BGE Fine-Tuning, Multi-BEIR & Judge Calibration (`rag-bench`)

### 3.1 Held-Out Contrastive BGE Fine-Tuning (`ragbench contrastive-train`)

Mined `128` BM25 hard-negative triples strictly from `mteb/scifact` `qrels/train.tsv` (asserting `test_qids` disjoint) and fine-tuned upper BERT layers (`4, 5` + pooler = `3,696,768 / 33,360,000` params) using symmetric InfoNCE ($\tau = 0.05$, 2 epochs, `165.45s` CPU, loss `1.457 -> 0.9898`), evaluated on **`80` held-out `qrels/test.tsv` queries × `1,000` SciFact docs**:

| Encoder on Held-Out `SciFact Test` (1,000 Docs × 80 Queries) | Recall@1 | Recall@10 | MRR@10 | nDCG@10 |
|---|---:|---:|---:|---:|
| `BAAI/bge-small-en-v1.5` Zero-Shot | `0.6410` | `0.8662` | `0.7375` | `0.7642` |
| **`BAAI/bge-small-en-v1.5` BM25 Hard-Neg InfoNCE** | **`0.6473` (`+0.0063`)** | `0.8662` | **`0.7537` (`+0.0162`)** | **`0.7757` (`+0.0115`)** |

### 3.2 Full-Corpus SciFact (`5,183` Docs × `300` Queries) Fusion Study & OOD `NFCorpus`

- **Full-Corpus `SciFact` Baseline (`scripts/fusion_study.py`):** `Contextual BM25` = **`0.6367` nDCG@10** (`0.4961` R@1, `0.7648` R@10, `0.6015` MRR@10), `BGE Zero-Shot Dense` = `0.5849`, `BGE Hard-Neg Fine-Tuned Dense` = **`0.6121` (`+0.0272`)**, **`Hybrid RRF (BM25 + BGE Zero-Shot, k=20)` = `0.6610`**, `Neural ColBERT MaxSim` = **`0.6752`**.
- **Cross-Domain Generalization (`SciFact` vs Unseen `NFCorpus` via `ragbench beir-multi`, `50` queries):**

| Dataset | Retrieval Arm | Recall@10 | MRR@10 | nDCG@10 | p50 (ms) |
|---|---|---:|---:|---:|---:|
| `scifact` (`600` docs) | Contextual BM25 | `0.9310` | `0.8467` | `0.8626` | `12.15` |
| `scifact` (`600` docs) | Contextual Hybrid RRF | `0.8710` | `0.7327` | `0.7586` | `9.47` |
| `scifact` (`600` docs) | BGE Zero-Shot Dense | `0.8660` | `0.7673` | `0.7878` | `37.07` |
| `scifact` (`600` docs) | **BGE Hard-Neg Fine-Tuned Dense** | `0.9000` | `0.7901` | **`0.8141` (`+0.0263`)** | **`33.85`** |
| `scifact` (`600` docs) | BGE + MS-MARCO Fusion | `0.9560` | `0.8587` | `0.8791` | `1635.21` |
| `nfcorpus` (`1,047` docs, OOD) | Contextual BM25 | `0.1802` | `0.6302` | `0.3789` | `7.81` |
| `nfcorpus` (`1,047` docs, OOD) | Contextual Hybrid RRF | `0.1794` | `0.6239` | `0.4077` | `10.08` |
| `nfcorpus` (`1,047` docs, OOD) | BGE Zero-Shot Dense | `0.1911` | `0.7850` | `0.4644` | `26.94` |
| `nfcorpus` (`1,047` docs, OOD) | BGE + MS-MARCO Fusion | `0.1963` | `0.6725` | `0.4222` | `1681.47` |
| `nfcorpus` (`1,047` docs, OOD) | **BGE Hard-Neg Fine-Tuned Dense** | **`0.2005`** | `0.7770` | **`0.4755` (`+0.0111`)** | **`32.48`** |

**Key Domain-Transfer Insight:** Freezing lower BERT layers `0..3` prevented catastrophic overfitting to SciFact: our fine-tuned BGE improved **out-of-distribution `NFCorpus` nDCG@10 (`0.4644 -> 0.4755`)** while heavy MS-MARCO/BM25 heuristic fusion degraded NFCorpus to `0.4222` at `51.8×` higher latency.

### 3.3 Groundedness Judge Calibration (`ragbench judge-calibrate --nli`)

Evaluated across `16` curated grounding/paraphrase/contradiction cases:

| Judge Backend | Accuracy | Precision | Recall | F1 | Cohen's $\kappa$ |
|---|---:|---:|---:|---:|---:|
| `lexical` (token overlap) | `81.25%` | `100.0%` | `62.5%` | `0.7692` | `0.625` |
| **`msmarco`** (`ms-marco-MiniLM-L-6-v2` + lexical) | **`93.75%`** | `88.89%` | **`100.0%`** | **`0.9412`** | **`0.875`** |
| `nli_deberta` (`nli-deberta-v3-xsmall` 3-class NLI) | `75.00%` | **`100.0%`** | `50.0%` | `0.6667` | `0.500` |

`nli-deberta-v3-xsmall` catches **100% of contradictions (`precision=1.0`)**, but classifies compact technical paraphrases as `neutral` (`recall=0.50`) under strict entailment thresholding ($\ge 0.45$).

---

## 4. Pure-RL vs SFT-Assisted GRPO & Unified Serving (`lora-forge`)

### 4.1 Pure On-Policy RL vs SFT-Assisted GRPO (`loraforge grpo-ablate`)

| Variant (`SmolLM2-135M-Instruct`, 8 Steps, G=3) | Init Reward | Final Reward | Final Valid JSON | Mean KL | Wall Time |
|---|---:|---:|---:|---:|---:|
| **SFT-Assisted GRPO** (`g=0` seeded + `0.1*teacher_loss`) | `0.00` | **`0.85`** | **`100.0%`** | `0.9383` | `55.23 s` |
| **Pure On-Policy RL GRPO** (zero seeding, zero NLL) | `0.00` | `0.00` | `0.0%` | `0.0000` | `56.06 s` |

When base valid-JSON probability is $\approx 0$ at 135M scale, all `G=3` unguided rollouts score `0.0` sparse reward, collapsing group-normalized advantages to zero — cleanly validating cold-start SFT prior to RLVR.

### 4.2 Unified `GQA + PagedKVCache + Continuous Batching` Engine (`loraforge unified-serve`)

Wiring `GroupedQueryAttention` directly inside `NanoLLM` (`TransformerBlock`) paired with physical `PagedKVCache` blocks and prefix-cached continuous batching achieves:
- **`4.0×` KV-Head Projection Reduction** (`8Q / 2KV`)
- **`16.0×` Paged Memory Savings** (`8,192 B` paged vs `131,072 B` contiguous max, `31.25%` internal fragmentation)
- **`55.71%` Padding Waste Eliminated** (`2.26×` compute-op reduction, `75.0%` prefix cache hit rate, `544.2 tok/s` CPU)

---

## Reproduction Commands

```bash
# 1. forge-agent scaling, zero-exec verifier, memory ablation, flywheel export & 3-seed local eval
cd d:\projects\forge-agent
forge research-scaling --limit 12 --neural --neural-limit 4 --neural-samples 4 --json
forge verifier-eval --train-count 8 --json
forge memory-eval --limit 12 --json
forge export-flywheel --out .forge/flywheel_trajectories.jsonl --json
python scripts/eval_real_llm.py --provider local_hf --seeds 3

# 2. rag-bench contrastive BGE fine-tuning, multi-BEIR, full SciFact fusion CSV & NLI calibration
cd d:\projects\rag-bench
ragbench contrastive-train --triples 128 --epochs 2 --eval-corpus 1000 --eval-queries 80 --json
ragbench beir-multi --corpus-limit 600 --query-limit 50 --json
python scripts/fusion_study.py
ragbench judge-calibrate --nli --json
ragbench eval-gate --min-ndcg 0.35

# 3. lora-forge unified GQA+PagedKV serving, GRPO ablation & closed-loop Data Flywheel
cd d:\projects\lora-forge
loraforge unified-serve --json
loraforge grpo-ablate --steps 8 --group-size 3 --json
loraforge flywheel-distill --method lora --epochs 5 --json
```
