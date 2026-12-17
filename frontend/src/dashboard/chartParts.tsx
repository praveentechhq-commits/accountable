// Parts both Recharts charts share: colors, the two-line month ticks, the tooltip and motion (7.6).
import type { ReactNode } from "react";
import type { MonthPoint } from "../lib/chartData";

// Hex values from tokens.css: SVG attributes don't read CSS variables everywhere.
export const SEA = "#06d6a0";
export const MIST = "#e4ebed";
export const SLATE = "#4e6a75";
export const MIDNIGHT = "#073b4c";
export const AXIS = { fill: SLATE, fontSize: 11, fontFamily: "JetBrains Mono, monospace" };
export const LABEL = { fill: MIDNIGHT, fontSize: 12, fontFamily: "JetBrains Mono, monospace", fontWeight: 600 };

/** Short animations, switched off when the computer asks for reduced motion. */
export function animate(): { isAnimationActive: boolean; animationDuration: number } {
  const reduced =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return { isAnimationActive: !reduced, animationDuration: 400 };
}

/** "Jan" with "2026" below it on the first month and on January. */
export function MonthTick(props: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: unknown };
  points: MonthPoint[];
}) {
  const point = props.points.find((p) => p.month === props.payload?.value);
  if (!point) return null;
  return (
    <g transform={`translate(${props.x},${props.y})`}>
      <text y={12} textAnchor="middle" fill={SLATE} fontSize={12}>
        {point.label}
      </text>
      {point.year && (
        <text y={27} textAnchor="middle" fill={SLATE} fontSize={12}>
          {point.year}
        </text>
      )}
    </g>
  );
}

/** The tooltip for one month: its name, bold, then the figure. */
export function MonthTooltip({
  active,
  payload,
  figure,
}: {
  active?: boolean;
  payload?: readonly { payload?: MonthPoint }[];
  figure: (point: MonthPoint) => ReactNode;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="tooltip">
      <b>
        {point.long}
        {point.partial ? " so far" : ""}
      </b>
      <br />
      {figure(point)}
    </div>
  );
}
