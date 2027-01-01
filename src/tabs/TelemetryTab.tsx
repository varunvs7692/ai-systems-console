import type { ServicePromStats } from "../types";

export interface TelemetryTabProps {
  promStats: ServicePromStats[];
  fetchMetricsSnapshot: () => Promise<void>;
}

export function TelemetryTab({ promStats, fetchMetricsSnapshot }: TelemetryTabProps) {
  return (
    <div>
      <div className="grid-3">
        {promStats.map((s) => (
          <div key={s.name} className="card">
            <h3>{s.name} Prometheus Metrics</h3>
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div>Endpoint: <strong>{s.url}/metrics</strong></div>
              <div>Requests Handled: <strong>{s.totalReqs}</strong></div>
              <div>401 Auth Rejections: <strong>{s.authBlocks}</strong></div>
              <div>429 Rate Limited: <strong>{s.rateLimited}</strong></div>
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <h3>Raw Prometheus / OpenMetrics Exposition</h3>
        <button className="btn sec" style={{ marginLeft: 0, marginBottom: 12 }} onClick={() => void fetchMetricsSnapshot()}>
          Refresh /metrics
        </button>
        <pre>
          {promStats
            .map((s) => {
              if (s.online) return `### ${s.name}\n${s.raw}`;
              if (s.status === 401) {
                return `### ${s.name}\n(HTTP 401 Unauthorized — check API key configuration)`;
              }
              if (s.status !== undefined && s.status >= 200 && s.status < 300) {
                return `### ${s.name}\n(invalid non-Prometheus response, HTTP ${s.status})`;
              }
              return `### ${s.name}\n(offline${s.status !== undefined ? `, HTTP ${s.status}` : ""})`;
            })
            .join("\n")}
        </pre>
      </div>
    </div>
  );
}
