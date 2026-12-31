export interface SnapshotPayload {
  generatedAt: string;
  health: { forge: boolean; rag: boolean; lora: boolean };
  metrics: {
    onlineServices: number;
    totalRequests: number;
    authBlocks: number;
    rateLimited: number;
    piiRedactions: number;
  };
  latestRuns: Array<{
    run_id: string;
    task_id: string;
    mode: string;
    resolved: boolean;
    cost_usd: number;
    latency_ms: number;
  }>;
  ragFaithfulness: number | null;
  ragCitationCount: number;
  scifactArms: Array<{ arm_name: string; ndcg_at_10: number; mrr_at_10: number }>;
  loraArms: Array<{ arm_name: string; json_valid_rate: number; decode_tokens_per_sec: number }>;
}

function cleanText(value: string): string {
  // Strip control characters and escape backslashes, pipes, and backticks for safe Markdown rendering.
  return Array.from(value)
    .filter((ch) => ch >= " " && ch !== "\x7f")
    .join("")
    .replace(/[\\|`]/g, "\\$&")
    .slice(0, 160);
}

export function buildSnapshotMarkdown(snap: SnapshotPayload): string {
  const lines = [
    "# AI Systems Control Plane Snapshot",
    "",
    `- Generated: ${cleanText(snap.generatedAt)}`,
    `- Health: forge=${snap.health.forge}, rag=${snap.health.rag}, lora=${snap.health.lora}`,
    `- Metrics: requests=${snap.metrics.totalRequests}, auth_401=${snap.metrics.authBlocks}, rate_429=${snap.metrics.rateLimited}, pii=${snap.metrics.piiRedactions}`,
    `- RAG Faithfulness: ${snap.ragFaithfulness ?? "N/A"} (${snap.ragCitationCount} citations)`,
  ];
  if (snap.latestRuns.length > 0) {
    lines.push("", "## Latest Forge Runs", "", "| Run | Task | Mode | Resolved | Cost | Latency |", "| --- | --- | --- | --- | --- | --- |");
    for (const r of snap.latestRuns.slice(0, 10)) {
      lines.push(
        `| ${cleanText(r.run_id)} | ${cleanText(r.task_id)} | ${cleanText(r.mode)} | ${r.resolved} | ${r.cost_usd} | ${r.latency_ms}ms |`
      );
    }
  }
  if (snap.scifactArms.length > 0) {
    lines.push("", "## SciFact Arms", "");
    for (const a of snap.scifactArms) {
      lines.push(`- ${cleanText(a.arm_name)}: nDCG@10=${a.ndcg_at_10.toFixed(4)}, MRR@10=${a.mrr_at_10.toFixed(4)}`);
    }
  }
  if (snap.loraArms.length > 0) {
    lines.push("", "## LoRA Arms", "");
    for (const a of snap.loraArms) {
      lines.push(`- ${cleanText(a.arm_name)}: json_valid=${a.json_valid_rate}, decode_tps=${a.decode_tokens_per_sec}`);
    }
  }
  lines.push(
    "",
    "---",
    "_Generated with [AI Systems Console](https://github.com/varunvs7692/ai-systems-console) by Varun Sahu._",
    ""
  );
  return lines.join("\n");
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
