import type { BootstrapComparison, PretrainPoint } from "./types";

export function PretrainScalingSvg({
  points,
  alpha,
  r2,
}: {
  points: PretrainPoint[];
  alpha: number;
  r2: number;
}) {
  const w = 440;
  const h = 190;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const logsC = points.map((p) => Math.log10(Math.max(1, p.compute_flops)));
  const minC = Math.min(...logsC) - 0.15;
  const maxC = Math.max(...logsC) + 0.15;
  const maxL = Math.max(...points.map((p) => p.val_loss), 0.65);

  const sx = (cLog: number) =>
    padL + ((cLog - minC) / Math.max(1e-6, maxC - minC)) * (w - padL - padR);
  const sy = (loss: number) => padT + (1 - loss / maxL) * (h - padT - padB);
  const poly = points
    .map((p, idx) => `${sx(logsC[idx]).toFixed(1)},${sy(p.val_loss).toFixed(1)}`)
    .join(" ");

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="rgba(148,163,184,0.35)" />
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="rgba(148,163,184,0.35)" />
      <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={poly} />
      {points.map((p, idx) => {
        const cx = sx(logsC[idx]);
        const cy = sy(p.val_loss);
        return (
          <g key={p.scale_name}>
            <circle cx={cx} cy={cy} r={5} fill="#34d399" stroke="#050914" strokeWidth="1.5" />
            <text x={cx} y={cy - 10} fill="#f1f5f9" fontSize="10" textAnchor="middle">
              {p.scale_name}: {p.val_loss.toFixed(3)}
            </text>
            <text x={cx} y={h - padB + 14} fill="#94a3b8" fontSize="9.5" textAnchor="middle">
              {(p.compute_flops / 1e9).toFixed(1)}G FLOPs
            </text>
          </g>
        );
      })}
      <text x={w - padR} y={padT + 8} fill="#38bdf8" fontSize="10.5" textAnchor="end">
        alpha = {alpha.toFixed(3)} | R2 = {r2.toFixed(3)}
      </text>
    </svg>
  );
}

export function BootstrapForestSvg({ items }: { items: BootstrapComparison[] }) {
  const w = 460;
  const rowH = 34;
  const h = 32 + items.length * rowH;
  const zeroX = 248;
  const scale = 1100;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
      <line
        x1={zeroX}
        y1={14}
        x2={zeroX}
        y2={h - 14}
        stroke="rgba(148,163,184,0.45)"
        strokeDasharray="3,3"
      />
      <text x={zeroX} y={11} fill="#94a3b8" fontSize="9.5" textAnchor="middle">
        Zero Effect (0.000)
      </text>
      {items.map((it, i) => {
        const y = 30 + i * rowH;
        const x1 = zeroX + it.ciLow * scale;
        const x2 = zeroX + it.ciHigh * scale;
        const xm = zeroX + it.meanDelta * scale;
        const col = it.significant ? "#34d399" : "#fbbf24";
        return (
          <g key={it.label}>
            <text x={4} y={y - 2} fill="#cbd5e1" fontSize="9.5">
              {it.label}
            </text>
            <text x={4} y={y + 10} fill={col} fontSize="9">
              {it.meanDelta >= 0 ? "+" : ""}
              {it.meanDelta.toFixed(4)} [{it.ciLow.toFixed(3)}, {it.ciHigh.toFixed(3)}] p={it.pValue.toFixed(4)}
            </text>
            <line
              x1={Math.min(w - 8, Math.max(210, x1))}
              y1={y + 4}
              x2={Math.min(w - 8, Math.max(210, x2))}
              y2={y + 4}
              stroke={col}
              strokeWidth="2.5"
            />
            <circle cx={Math.min(w - 8, Math.max(210, xm))} cy={y + 4} r={4} fill={col} />
          </g>
        );
      })}
    </svg>
  );
}
