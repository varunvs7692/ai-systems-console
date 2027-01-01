export type TabId = "agents" | "rag" | "llm" | "telemetry" | "research";

export interface HealthState {
  forge: boolean;
  rag: boolean;
  lora: boolean;
}

export interface TaskItem {
  task_id: string;
  title: string;
  difficulty: string;
}

export interface SpanItem {
  name: string;
  stage: string;
  duration_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
}

export interface RunSummary {
  run_id: string;
  task_id: string;
  mode: string;
  resolved: boolean;
  cost_usd: number;
  latency_ms: number;
  diff?: string;
}

export interface ApprovalReq {
  request_id: string;
  summary: string;
  reason: string;
  diff_preview: string;
}

export interface PolyglotRank {
  path: string;
  score: number;
}

export interface PolyglotMapData {
  languages: string[];
  files_indexed: number;
  cross_file_edges: number;
  top_pagerank: PolyglotRank[];
}

export interface SweBenchRow {
  task_id: string;
  repo: string;
  description: string;
}

export interface SweLocRow {
  mode: string;
  tasks_evaluated: number;
  mean_repo_files: number;
  recall_at_1: number;
  recall_at_5: number;
  mrr: number;
  mean_latency_ms: number;
}

export interface RagCitation {
  chunk_id: string;
  heading_path: string;
  score: number;
  excerpt: string;
}

export interface RagResult {
  answer: string;
  abstained: boolean;
  faithfulness_score: number;
  cache_hit: boolean;
  latency_ms: number;
  citations: RagCitation[];
}

export interface RouteDecision {
  strategy: string;
  reason: string;
  confidence: number;
}

export interface SciFactArm {
  arm_name: string;
  corpus_docs: number;
  num_queries: number;
  recall_at_1: number;
  recall_at_10: number;
  mrr_at_10: number;
  ndcg_at_10: number;
  p95_latency_ms: number;
}

export interface LoraArm {
  arm_name: string;
  trainable_params: number;
  trainable_pct: number;
  size_kb: number;
  json_valid_rate: number;
  tool_exact_acc: number;
  general_retention_acc: number;
  decode_tokens_per_sec: number;
}

export interface InternalsBench {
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

export interface ServicePromStats {
  name: string;
  url: string;
  online: boolean;
  status?: number;
  raw: string;
  totalReqs: number;
  authBlocks: number;
  rateLimited: number;
  piiRedactions: number;
}
