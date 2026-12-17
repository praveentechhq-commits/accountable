// Deals won by month (6.4): Sea Green columns, at most 24px wide, rounded at the top only.
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import { ChartPanel, ChartTable } from "../components/ChartPanel";
import { niceTicks } from "../lib/chartData";
import type { MonthPoint } from "../lib/chartData";
import { animate, AXIS, LABEL, MIST, MonthTick, MonthTooltip, SEA } from "./chartParts";

const deals = (n: number) => `${n} ${n === 1 ? "deal" : "deals"} won`;

export function DealsWonChart({ points }: { points: MonthPoint[] }) {
  const last = points.length - 1;
  const counts = points.map((p) => p.count);
  const ticks = niceTicks(Math.max(...counts), 4);
  const desc =
    `Number of deals won each month, ${points[0].long} to ${points[last].long}, ` +
    `between ${Math.min(...counts)} and ${Math.max(...counts)} a month. ${points[last].long} so far: ${points[last].count}.`;

  return (
    <ChartPanel
      title="Deals won by month"
      sub="Number of deals won, by close date"
      className="span-5"
      table={
        <ChartTable
          caption="Deals won by month"
          headings={["Month", "Deals won"]}
          rows={points.map((p) => ({ key: p.month, cells: [`${p.long}${p.partial ? " so far" : ""}`, p.count] }))}
        />
      }
    >
      <div className="chart" data-testid="deals-chart">
        <BarChart
          data={points}
          responsive
          style={{ width: "100%", height: "100%" }}
          margin={{ top: 24, right: 8, bottom: 4, left: 0 }}
          barCategoryGap="22%"
          title="Deals won by month"
          desc={desc}
        >
          <CartesianGrid vertical={false} stroke={MIST} />
          <XAxis
            dataKey="month"
            interval={0}
            height={40}
            tickLine={false}
            axisLine={false}
            tick={(props) => <MonthTick {...props} points={points} />}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={AXIS} />
          <Tooltip
            cursor={{ fill: MIST, fillOpacity: 0.6, radius: 6 }}
            isAnimationActive={false}
            content={(props) => <MonthTooltip {...props} figure={(p) => deals(p.count)} />}
          />
          <Bar dataKey="count" fill={SEA} radius={[4, 4, 0, 0]} maxBarSize={24} {...animate()}>
            <LabelList
              dataKey="count"
              content={({ x, y, width, value, index }) =>
                index === last ? (
                  <text x={Number(x) + Number(width) / 2} y={Number(y) - 8} textAnchor="middle" {...LABEL}>
                    {String(value)}
                  </text>
                ) : null
              }
            />
          </Bar>
        </BarChart>
      </div>
    </ChartPanel>
  );
}
