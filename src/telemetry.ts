export function sumPromMetric(raw: string, prefix: string): number {
  if (!raw || !prefix) return 0;
  let sum = 0;
  for (const rawLine of raw.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.startsWith(prefix)) continue;
    let idx = prefix.length;
    const next = line[idx];
    if (next === "{") {
      // Advance past label selector, respecting quoted strings and escape sequences.
      let inQuote = false;
      idx += 1;
      while (idx < line.length) {
        const ch = line[idx];
        if (inQuote) {
          if (ch === "\\") {
            idx += 2;
            continue;
          }
          if (ch === '"') inQuote = false;
        } else if (ch === '"') {
          inQuote = true;
        } else if (ch === "}") {
          idx += 1;
          break;
        }
        idx += 1;
      }
      if (inQuote || line[idx - 1] !== "}") continue;
    } else if (next !== " " && next !== "\t") {
      continue;
    }
    const rest = line.slice(idx).trim();
    if (!rest) continue;
    // First whitespace-delimited token after metric/labels is the sample value (ignoring optional timestamp).
    const valToken = rest.split(/\s+/)[0];
    const val = Number(valToken);
    if (Number.isFinite(val)) sum += val;
  }
  return Math.round(sum);
}

export function isPrometheusText(res: Response, body: string): boolean {
  if (!res.ok) return false;
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("text/html") || ct.includes("application/json")) return false;
  const trimmed = body.trimStart();
  if (!trimmed) return false;
  const lowerStart = trimmed.slice(0, 64).toLowerCase();
  if (
    lowerStart.startsWith("<!doctype") ||
    lowerStart.startsWith("<html") ||
    lowerStart.startsWith("{") ||
    lowerStart.startsWith("[") ||
    lowerStart.startsWith("<")
  ) {
    return false;
  }
  return true;
}

export async function safeParseJson(res: Response): Promise<unknown | null> {
  if (!res.ok) return null;
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (!ct.includes("application/json")) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function safeParseJsonObject(
  res: Response
): Promise<Record<string, unknown> | null> {
  const data = await safeParseJson(res);
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return null;
}

export async function isHealthyJson(res: Response): Promise<boolean> {
  const data = await safeParseJsonObject(res);
  return data?.status === "ok";
}

export function safeJsonParseObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}
