import { test, expect } from "@playwright/test";

test("control plane UI renders all 5 tabs cleanly without console errors", async ({ page }) => {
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
});
