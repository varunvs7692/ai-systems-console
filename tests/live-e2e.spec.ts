import { test, expect } from "@playwright/test";
import {
  isHealthyJson,
  isPrometheusText,
  safeJsonParseObject,
  sumPromMetric,
} from "../src/telemetry";
import { buildSnapshotMarkdown } from "../src/utils/snapshot";

test(
  "control plane UI renders all 5 tabs cleanly offline without page errors",
  { tag: "@offline" },
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/");
    await expect(page.getByText(/AI Systems Control Plane/)).toBeVisible();
    await expect(page.getByText(/forge-agent \(:8000\):/)).toBeVisible();

    await page.getByRole("button", { name: /2\. Contextual RAG/ }).click();
    await expect(page.getByText("Query & Retrieval Strategy")).toBeVisible();

    await page.getByRole("button", { name: /3\. LoRA/ }).click();
    await expect(page.getByText("LoRA-Merged NanoLLM Inference Playground")).toBeVisible();

    await page.getByRole("button", { name: /4\. Prometheus/ }).click();
    await expect(page.getByText("Raw Prometheus / OpenMetrics Exposition")).toBeVisible();

    await page.getByRole("button", { name: /5\. Research/ }).click();
    await expect(page.getByText(/Closed-Loop Data Flywheel/)).toBeVisible();
    await expect(page.getByText(/Contrastive BGE nDCG@10/)).toBeVisible();
    expect(errors).toEqual([]);
  }
);

test(
  "control plane UI parses mocked backends across all tabs with zero console or page errors",
  { tag: "@mocked" },
  async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    const badResponses: string[] = [];
    const unmockedRoutes: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("requestfailed", (req) => {
      failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText || "failed"})`);
    });
    page.on("response", (res) => {
      if (res.status() >= 400) {
        badResponses.push(`${res.status()} ${res.request().method()} ${res.url()}`);
      }
    });

    await page.route("**/proxy/**", async (route) => {
      const url = new URL(route.request().url());
      const p = url.pathname;
      if (p.endsWith("/health")) {
        return route.fulfill({ json: { status: "ok" } });
      }
      if (p.endsWith("/metrics")) {
        const sample = [
          "# HELP http_requests_total Total HTTP requests",
          "# TYPE http_requests_total counter",
          'http_requests_total{method="GET",path="/api/\\"v1\\""} 14 1700000000000',
          "http_requests_total_created 999",
          'security_auth_rejections_total{reason="bad}key"} 2',
          "security_rate_limited_total 1",
        ].join("\n");
        return route.fulfill({ contentType: "text/plain", body: sample });
      }
      if (p.endsWith("/api/tasks")) {
        return route.fulfill({
          json: [{ task_id: "task_08_currency_ledger", title: "Currency ledger split", difficulty: "hard" }],
        });
      }
      if (p.endsWith("/api/runs")) {
        return route.fulfill({
          json: [
            {
              run_id: "run-1",
              task_id: "task_08_currency_ledger",
              mode: "mcts_tree_search",
              resolved: true,
              cost_usd: 0.0012,
              latency_ms: 420,
            },
          ],
        });
      }
      if (p.endsWith("/api/approvals")) {
        return route.fulfill({ json: [] });
      }
      if (p.endsWith("/api/polyglot-map")) {
        return route.fulfill({
          json: {
            languages: ["python"],
            files_indexed: 5,
            cross_file_edges: 12,
            top_pagerank: [{ path: "src/app.py", score: 0.42 }],
          },
        });
      }
      if (p.endsWith("/api/benchmark")) {
        return route.fulfill({
          json: {
            report: {
              arms: [
                {
                  arm_name: "lora_r8",
                  trainable_params: 12000,
                  trainable_pct: 1.5,
                  size_kb: 48.2,
                  json_valid_rate: 0.95,
                  tool_exact_acc: 0.9,
                  general_retention_acc: 0.85,
                  decode_tokens_per_sec: 42,
                },
              ],
            },
          },
        });
      }
      if (p.endsWith("/proxy/lora/api/research/summary")) {
        return route.fulfill({
          json: {
            scaling_law: {
              power_law_exponent_alpha: -0.81,
              log_log_r2: 0.912,
            },
          },
        });
      }
      if (p.endsWith("/api/research/summary")) {
        return route.fulfill({ json: {} });
      }
      unmockedRoutes.push(p);
      return route.fulfill({ status: 404, json: { detail: `unmocked ${p}` } });
    });

    await page.goto("/");
    await expect(page.getByText(/forge-agent \(:8000\): ONLINE/)).toBeVisible();
    await expect(page.getByText(/rag-bench \(:8001\): ONLINE/)).toBeVisible();
    await expect(page.getByText(/lora-forge \(:8002\): ONLINE/)).toBeVisible();
    await expect(page.getByText("3 / 3 ONLINE")).toBeVisible();
    await expect(page.getByText("12 edges", { exact: true })).toBeVisible();
    await expect(page.getByText("src/app.py", { exact: true })).toBeVisible();
    await expect(page.getByText(/task_08_currency_ledger · mcts_tree_search/)).toBeVisible();
    // 14 requests per mocked service * 3 services = 42 (tests quoted-escape & optional timestamp parsing live in browser)
    await expect(page.getByText("42", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: /2\. Contextual RAG/ }).click();
    await expect(page.getByText("Query & Retrieval Strategy")).toBeVisible();

    await page.getByRole("button", { name: /3\. LoRA/ }).click();
    await expect(page.getByText("LoRA-Merged NanoLLM Inference Playground")).toBeVisible();
    await expect(page.getByRole("cell", { name: "lora_r8", exact: true })).toBeVisible();

    await page.getByRole("button", { name: /4\. Prometheus/ }).click();
    await expect(page.getByText("Raw Prometheus / OpenMetrics Exposition")).toBeVisible();
    await expect(page.getByText("Requests Handled: 14", { exact: true })).toHaveCount(3);
    await expect(page.getByText("401 Auth Rejections: 2", { exact: true })).toHaveCount(3);
    await expect(page.getByText("429 Rate Limited: 1", { exact: true })).toHaveCount(3);
    await expect(page.locator("pre")).toContainText(
      'http_requests_total{method="GET",path="/api/\\"v1\\""} 14 1700000000000'
    );
    await expect(page.locator("pre")).toContainText('security_auth_rejections_total{reason="bad}key"} 2');

    await page.getByRole("button", { name: /5\. Research/ }).click();
    await expect(page.getByText(/Closed-Loop Data Flywheel/)).toBeVisible();
    await expect(page.getByText(/Live Backend/)).toBeVisible();
    await expect(page.getByText("alpha = -0.81", { exact: true })).toBeVisible();
    await expect(page.getByText(/R2=0\.912/)).toBeVisible();

    // Tier 3 controls: polling toggle, Ctrl+K command palette tab jump, and snapshot export.
    const pauseBtn = page.getByRole("button", { name: "Pause Polling" });
    await pauseBtn.click();
    await expect(page.getByRole("button", { name: "Resume Polling" })).toBeVisible();

    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    await expect(palette).toBeVisible();
    await palette.getByRole("searchbox", { name: "Filter commands" }).fill("Forge Agent");
    await palette.getByRole("option", { name: /Forge Agent/ }).click();
    await expect(palette).toBeHidden();
    await expect(page.getByText("12 edges", { exact: true })).toBeVisible();

    const jsonDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export JSON" }).click();
    const jsonDownload = await jsonDownloadPromise;
    expect(jsonDownload.suggestedFilename()).toBe("control-plane-snapshot.json");

    const mdDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export MD" }).click();
    const mdDownload = await mdDownloadPromise;
    expect(mdDownload.suggestedFilename()).toBe("control-plane-snapshot.md");

    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(unmockedRoutes).toEqual([]);
    expect(badResponses).toEqual([]);
    expect(failedRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  }
);

test(
  "telemetry parsing helpers handle Prometheus, SPA HTML, and JSON edge cases",
  { tag: "@mocked" },
  async () => {
    expect(sumPromMetric("", "http_requests_total")).toBe(0);
    expect(sumPromMetric("http_requests_total 5", "")).toBe(0);
    const prom = [
      "# HELP http_requests_total Total",
      "# TYPE http_requests_total counter",
      "http_requests_total 3",
      "http_requests_total_created 999",
      'http_requests_total{path="/a\\"b\\\\"} 4 1700000000000',
      'http_requests_total{reason="bad}key"} 1.5e1',
      "http_requests_total{broken 99",
      'http_requests_total{unterminated="abc} 99',
      "http_requests_total{val=" + '"nan"} NaN',
      "http_requests_total{v=\"inf\"} +Inf",
      "http_requests_total{v=\"ninf\"} -Inf",
      "http_requests_total{v=\"ok\"} 2.4",
      "http_requests_total{v=\"ok2\"} 0.6",
    ].join("\r\n");
    // 3 + 4 + 15 + 2.4 + 0.6 = 25
    expect(sumPromMetric(prom, "http_requests_total")).toBe(25);
    expect(sumPromMetric("metric_a{x=\"1\"} 5\t1700", "metric_a")).toBe(5);
    expect(sumPromMetric("metric_a{x=\"1\"}", "metric_a")).toBe(0);

    const htmlRes = new Response("<!doctype html><html><body>SPA</body></html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
    expect(isPrometheusText(htmlRes, "<!doctype html><html><body>SPA</body></html>")).toBe(false);
    expect(await isHealthyJson(htmlRes)).toBe(false);

    const jsonResAsMetrics = new Response('{"status":"ok"}', {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    expect(isPrometheusText(jsonResAsMetrics, '{"status":"ok"}')).toBe(false);
    expect(await isHealthyJson(jsonResAsMetrics)).toBe(true);

    const badStatusJson = new Response('{"status":"degraded"}', {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    expect(await isHealthyJson(badStatusJson)).toBe(false);

    const validProm = new Response("http_requests_total 1\n", {
      status: 200,
      headers: { "content-type": "text/plain; version=0.0.4" },
    });
    expect(isPrometheusText(validProm, "http_requests_total 1\n")).toBe(true);
    expect(isPrometheusText(new Response("http_requests_total 1", { status: 500 }), "http_requests_total 1")).toBe(
      false
    );
    expect(isPrometheusText(new Response("   ", { status: 200, headers: { "content-type": "text/plain" } }), "   ")).toBe(
      false
    );

    expect(safeJsonParseObject("{bad")).toBeNull();
    expect(safeJsonParseObject("[]")).toBeNull();
    expect(safeJsonParseObject('{"name":"ok"}')).toEqual({ name: "ok" });

    const md = buildSnapshotMarkdown({
      generatedAt: "2027-01-01T00:00:00Z",
      health: { forge: true, rag: true, lora: false },
      metrics: { onlineServices: 2, totalRequests: 10, authBlocks: 0, rateLimited: 0, piiRedactions: 0 },
      latestRuns: [
        {
          run_id: "r1",
          task_id: "a\\|b`c",
          mode: "multi_agent",
          resolved: true,
          cost_usd: 0,
          latency_ms: 12,
        },
      ],
      ragFaithfulness: 0.9,
      ragCitationCount: 2,
      scifactArms: [],
      loraArms: [],
    });
    expect(md).toContain("a\\\\\\|b\\`c");
    expect(md).toContain("Generated with [AI Systems Console](https://github.com/varunvs7692/ai-systems-console) by Varun Sahu.");
  }
);

test(
  "SPA HTML 200 fallback on health, metrics, and research summary is rejected as offline",
  { tag: "@mocked" },
  async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.route("**/proxy/**", async (route) => {
      return route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><html><body><div id='root'>SPA Fallback</div></body></html>",
      });
    });

    await page.goto("/");
    await expect(page.getByText("forge-agent (:8000): OFFLINE")).toBeVisible();
    await expect(page.getByText(/Built by Varun Sahu · Apache-2\.0/)).toBeVisible();
    await expect(page.getByText("rag-bench (:8001): OFFLINE")).toBeVisible();
    await expect(page.getByText("lora-forge (:8002): OFFLINE")).toBeVisible();
    await expect(page.getByText("0 / 3 ONLINE")).toBeVisible();
    await expect(page.getByText("Auth + RateLimit")).toBeVisible();

    await page.getByRole("button", { name: /4\. Prometheus/ }).click();
    await expect(page.locator("pre")).toContainText("invalid non-Prometheus response, HTTP 200");

    await page.getByRole("button", { name: /5\. Research/ }).click();
    await expect(page.getByText(/Recorded v2 Fallback Snapshot/)).toBeVisible();
    await expect(page.getByText(/Live Backend/)).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  }
);

test(
  "HTTP 401 and 500 responses surface error banners and telemetry auth diagnostics",
  { tag: "@mocked" },
  async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.route("**/proxy/**", async (route) => {
      const p = new URL(route.request().url()).pathname;
      if (p.endsWith("/health")) return route.fulfill({ json: { status: "ok" } });
      if (p.endsWith("/metrics")) return route.fulfill({ status: 401, json: { detail: "Unauthorized" } });
      if (p.endsWith("/api/tasks")) {
        return route.fulfill({
          json: [{ task_id: "task_08_currency_ledger", title: "Currency ledger split", difficulty: "hard" }],
        });
      }
      if (p.endsWith("/api/runs") && route.request().method() === "POST") {
        return route.fulfill({ status: 401, json: { detail: "Unauthorized" } });
      }
      if (p.endsWith("/api/runs")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/approvals")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/polyglot-map")) {
        return route.fulfill({
          json: { languages: ["python"], files_indexed: 1, cross_file_edges: 0, top_pagerank: [] },
        });
      }
      if (p.endsWith("/api/benchmark")) return route.fulfill({ json: { report: { arms: [] } } });
      if (p.endsWith("/api/query/stream")) {
        return route.fulfill({ status: 500, json: { detail: "Internal Server Error" } });
      }
      if (p.endsWith("/api/research/summary")) return route.fulfill({ json: {} });
      return route.fulfill({ status: 404, json: { detail: `unmocked ${p}` } });
    });

    await page.goto("/");
    await expect(page.getByText("forge-agent (:8000): ONLINE")).toBeVisible();

    await page.getByRole("button", { name: "Run Pipeline" }).click();
    await expect(page.getByRole("alert")).toContainText("HTTP 401");
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);

    await page.getByRole("button", { name: /2\. Contextual RAG/ }).click();
    await page.getByRole("button", { name: "Execute Search" }).click();
    await expect(page.getByRole("alert")).toContainText("HTTP 500");

    await page.getByRole("button", { name: /4\. Prometheus/ }).click();
    await expect(page.locator("pre")).toContainText("HTTP 401 Unauthorized");
    expect(pageErrors).toEqual([]);
  }
);

test(
  "agent SSE stream handles malformed JSON, HITL approve/reject, runs 500, and EventSource close",
  { tag: "@mocked" },
  async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.addInitScript(() => {
      const w = window as unknown as { __esClosed?: number; __esCreated?: number };
      w.__esClosed = 0;
      w.__esCreated = 0;
      const OrigES = window.EventSource;
      class TrackedES extends OrigES {
        constructor(url: string | URL, init?: EventSourceInit) {
          super(url, init);
          w.__esCreated = (w.__esCreated || 0) + 1;
        }
        override close() {
          w.__esClosed = (w.__esClosed || 0) + 1;
          super.close();
        }
      }
      window.EventSource = TrackedES;
    });

    const decisions: Array<{ approved: boolean }> = [];
    let runsGetCount = 0;

    await page.route("**/proxy/**", async (route) => {
      const p = new URL(route.request().url()).pathname;
      const method = route.request().method();
      if (p.endsWith("/health")) return route.fulfill({ json: { status: "ok" } });
      if (p.endsWith("/metrics")) {
        return route.fulfill({ contentType: "text/plain", body: "http_requests_total 5\n" });
      }
      if (p.endsWith("/api/tasks")) {
        return route.fulfill({
          json: [{ task_id: "task_08_currency_ledger", title: "Currency ledger split", difficulty: "hard" }],
        });
      }
      if (p.endsWith("/api/runs") && method === "GET") {
        runsGetCount += 1;
        if (runsGetCount > 1) return route.fulfill({ status: 500, json: { detail: "db error" } });
        return route.fulfill({ json: [] });
      }
      if (p.endsWith("/api/runs") && method === "POST") {
        return route.fulfill({ json: { run_id: "run-sse-1" } });
      }
      if (p.endsWith("/api/runs/run-sse-1/events")) {
        const stream = [
          "event: span_start",
          "data: {not-valid-json",
          "",
          "event: approval_required",
          'data: {"request":{"request_id":"hitl-1","summary":"Review patch","reason":"risk","diff_preview":"-a\\n+b"}}',
          "",
          "event: run_complete",
          'data: {"name":"done","duration_ms":12}',
          "",
          "",
        ].join("\n");
        return route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body: stream,
        });
      }
      if (p.endsWith("/api/runs/run-sse-1")) {
        return route.fulfill({
          json: {
            run: { diff: "--- a.py\n+++ b.py\n-a\n+b" },
            spans: [{ name: "patch", stage: "exec", duration_ms: 12, prompt_tokens: 10, completion_tokens: 5, cost_usd: 0.001 }],
          },
        });
      }
      if (p.endsWith("/api/approvals/hitl-1") && method === "POST") {
        decisions.push(route.request().postDataJSON() as { approved: boolean });
        return route.fulfill({ json: { ok: true } });
      }
      if (p.endsWith("/api/approvals")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/polyglot-map")) {
        return route.fulfill({
          json: { languages: ["python"], files_indexed: 2, cross_file_edges: 1, top_pagerank: [] },
        });
      }
      if (p.endsWith("/api/benchmark")) return route.fulfill({ json: { report: { arms: [] } } });
      return route.fulfill({ status: 404, json: { detail: `unmocked ${p}` } });
    });

    await page.goto("/");
    await expect(page.getByText("forge-agent (:8000): ONLINE")).toBeVisible();
    await page.getByRole("button", { name: "Run Pipeline" }).click();

    await expect(page.locator("pre")).toContainText("(malformed JSON event)");
    await expect(page.getByText("Pending HITL Approval")).toBeVisible();
    await expect(page.locator("pre")).toContainText("[run_complete]");
    await expect(page.getByRole("cell", { name: "patch", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Pending HITL Approval")).toHaveCount(0);
    expect(decisions).toEqual([{ approved: true, reviewer: "console-ui", comment: "Approved" }]);

    // Run again and test Reject flow
    await page.getByRole("button", { name: "Run Pipeline" }).click();
    await expect(page.getByText("Pending HITL Approval")).toBeVisible();
    await page.getByRole("button", { name: "Reject" }).click();
    await expect(page.getByText("Pending HITL Approval")).toHaveCount(0);
    expect(decisions[1]).toEqual({ approved: false, reviewer: "console-ui", comment: "Rejected" });

    const counts = await page.evaluate(() => {
      const w = window as unknown as { __esClosed?: number; __esCreated?: number };
      return { created: w.__esCreated || 0, closed: w.__esClosed || 0 };
    });
    expect(counts.created).toBe(2);
    expect(counts.closed).toBeGreaterThanOrEqual(2);
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  }
);

test(
  "RAG SSE stream, CRAG mode, and multimodal upload render mocked responses cleanly",
  { tag: "@mocked" },
  async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await page.route("**/proxy/**", async (route) => {
      const p = new URL(route.request().url()).pathname;
      if (p.endsWith("/health")) return route.fulfill({ json: { status: "ok" } });
      if (p.endsWith("/metrics")) {
        return route.fulfill({
          contentType: "text/plain",
          body: "http_requests_total 3\npii_redactions_total 2\n",
        });
      }
      if (p.endsWith("/api/tasks")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/runs")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/approvals")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/polyglot-map")) {
        return route.fulfill({
          json: { languages: ["python"], files_indexed: 1, cross_file_edges: 0, top_pagerank: [] },
        });
      }
      if (p.endsWith("/api/benchmark")) return route.fulfill({ json: { report: { arms: [] } } });
      if (p.endsWith("/api/query/stream")) {
        const sse = [
          'data: {"stage":"cache_check","detail":"miss"}\r\n\r\n',
          'data: {"stage":"retrieve","detail":"5 chunks"}\r\n\r\n',
          'data: {"stage":"complete","response":{"answer":"SSE grounded answer","abstained":false,"faithfulness_score":0.92,"cache_hit":false,"latency_ms":41,"citations":[{"chunk_id":"c1","heading_path":"Sec 1","score":0.9,"excerpt":"excerpt text"}]}}\r\n\r\n',
        ].join("");
        return route.fulfill({ status: 200, contentType: "text/event-stream", body: sse });
      }
      if (p.endsWith("/api/crag")) {
        return route.fulfill({
          json: {
            sub_queries: ["q1", "q2"],
            corrective_rewrites: ["r1"],
            dropped_noise_ids: ["n1"],
            needs_web_fallback: false,
            response: {
              answer: "CRAG grounded answer",
              abstained: false,
              faithfulness_score: 0.88,
              cache_hit: false,
              latency_ms: 85,
              citations: [],
            },
          },
        });
      }
      if (p.endsWith("/api/ingest/upload")) {
        return route.fulfill({
          json: { filename: "note.txt", ingested_docs: 1, total_chunks: 14 },
        });
      }
      return route.fulfill({ status: 404, json: { detail: `unmocked ${p}` } });
    });

    await page.goto("/");
    await expect(page.getByText("rag-bench (:8001): ONLINE")).toBeVisible();
    // PII redactions scraped across 3 services * 2 = 6
    await expect(page.getByText(/PII: 6/)).toBeVisible();

    await page.getByRole("button", { name: /2\. Contextual RAG/ }).click();
    await page.getByRole("button", { name: "Execute Search" }).click();
    await expect(page.getByText("SSE grounded answer")).toBeVisible();
    await expect(page.locator("pre")).toContainText("[cache_check] miss");
    await expect(page.locator("pre")).toContainText("[retrieve] 5 chunks");
    await expect(page.getByText("c1", { exact: true })).toBeVisible();

    await page.getByLabel(/Enable Corrective RAG/).check();
    await page.getByRole("button", { name: "Execute Search" }).click();
    await expect(page.getByText("CRAG grounded answer")).toBeVisible();
    await expect(page.getByText(/CRAG sub_queries=2 \| rewrites=1 \| dropped_noise=1/)).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles({
      name: "note.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("sample knowledge document"),
    });
    await expect(page.getByText("Ingested note.txt: +1 doc(s), total chunks=14")).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  }
);

test(
  "Tier 4 controls wire SARIF download, /api/route, OpenAI SSE streaming, and ErrorBoundary reset",
  { tag: "@mocked" },
  async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    let sawRoutedStrategy = "";
    let researchCalls = 0;

    await page.route("**/proxy/**", async (route) => {
      const p = new URL(route.request().url()).pathname;
      if (p.endsWith("/health")) return route.fulfill({ json: { status: "ok" } });
      if (p.endsWith("/metrics")) return route.fulfill({ contentType: "text/plain", body: "http_requests_total 2\n" });
      if (p.endsWith("/api/tasks")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/runs")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/approvals")) return route.fulfill({ json: [] });
      if (p.endsWith("/api/polyglot-map")) {
        return route.fulfill({ json: { languages: ["python"], files_indexed: 2, cross_file_edges: 1, top_pagerank: [] } });
      }
      if (p.endsWith("/api/audit")) {
        return route.fulfill({
          json: {
            version: "2.1.0",
            runs: [{ results: [{ ruleId: "forge/os_system", level: "error" }] }],
          },
        });
      }
      if (p.endsWith("/api/route")) {
        return route.fulfill({
          json: { strategy: "graph_hybrid_rrf", reason: "Multi-hop architecture query", confidence: 0.91 },
        });
      }
      if (p.endsWith("/api/query/stream")) {
        const body = route.request().postDataJSON() as { strategy?: string };
        sawRoutedStrategy = String(body.strategy || "");
        const sse =
          'data: {"stage":"complete","response":{"answer":"Routed answer","abstained":false,"faithfulness_score":0.95,"cache_hit":false,"latency_ms":18,"citations":[]}}\n\n';
        return route.fulfill({ status: 200, contentType: "text/event-stream", body: sse });
      }
      if (p.endsWith("/api/benchmark")) return route.fulfill({ json: { report: { arms: [] } } });
      if (p.endsWith("/v1/chat/completions")) {
        const sse = [
          'data: {"id":"c1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant","content":"Hello"},"finish_reason":null}]}',
          'data: {"id":"c1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":" SSE!"},"finish_reason":null}]}',
          'data: {"id":"c1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}',
          "data: [DONE]",
          "",
        ].join("\n\n");
        return route.fulfill({ status: 200, contentType: "text/event-stream", body: sse });
      }
      if (p.endsWith("/proxy/lora/api/research/summary")) {
        researchCalls += 1;
        if (researchCalls === 1) {
          return route.fulfill({ json: { scaling_law: { points: [{ scale_name: "broken" }] } } });
        }
        return route.fulfill({ json: {} });
      }
      if (p.endsWith("/api/research/summary")) return route.fulfill({ json: {} });
      return route.fulfill({ status: 404, json: { detail: `unmocked ${p}` } });
    });

    await page.goto("/");
    await expect(page.getByText("forge-agent (:8000): ONLINE")).toBeVisible();

    const sarifDownloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download Audit SARIF" }).click();
    const sarifDownload = await sarifDownloadPromise;
    expect(sarifDownload.suggestedFilename()).toBe("forge-audit.sarif");
    await expect(page.getByText("Downloaded forge-audit.sarif (1 finding(s))")).toBeVisible();

    await page.getByRole("button", { name: /2\. Contextual RAG/ }).click();
    await page.getByLabel(/Auto-Route Query/).check();
    await page.getByRole("button", { name: "Execute Search" }).click();
    await expect(page.getByText(/Auto-Route: graph_hybrid_rrf/)).toBeVisible();
    await expect(page.getByText(/confidence=0\.91/)).toBeVisible();
    await expect(page.getByText("Routed answer")).toBeVisible();
    expect(sawRoutedStrategy).toBe("graph_hybrid_rrf");

    await page.getByRole("button", { name: /3\. LoRA/ }).click();
    await page.getByLabel(/Use OpenAI \/v1\/chat\/completions/).check();
    await page.getByRole("button", { name: "Generate Tokens" }).click();
    await expect(page.locator("pre")).toContainText("Hello SSE!");
    await expect(page.locator("pre")).toContainText("mode=openai_sse");

    await page.getByRole("button", { name: /5\. Research/ }).click();
    await expect(page.getByText(/Research & Scaling Laws encountered a rendering error/)).toBeVisible();
    await page.getByRole("button", { name: "Reset Panel" }).click();
    await expect(page.getByText(/Closed-Loop Data Flywheel/)).toBeVisible();
    expect(pageErrors).toEqual([]);
  }
);
