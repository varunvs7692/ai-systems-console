import { test, expect } from "@playwright/test";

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

    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(unmockedRoutes).toEqual([]);
    expect(badResponses).toEqual([]);
    expect(failedRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  }
);
