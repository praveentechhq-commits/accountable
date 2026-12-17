// Revenue won by month (6.4): one Sea Green line, 2px, with 10px markers and a 10% tint under it.
import { Area, CartesianGrid, ComposedChart, LabelList, Line, Tooltip, XAxis, YAxis } from "recharts";
import { ChartPanel, ChartTable } from "../components/ChartPanel";
import { niceTicks } from "../lib/chartData";
import type { MonthPoint } from "../lib/chartData";
import { money, shortMoney } from "../lib/format";
import { animate, AXIS, LABEL, MIST, MonthTick, MonthTooltip, SEA } from "./chartParts";

export function RevenueChart({ points }: { points: MonthPoint[] }) {
  const max = Math.max(...points.map((p) => p.value));
  const top = points.findIndex((p) => p.value === max);
  const last = points.length - 1;
  const ticks = niceTicks(max, 4);
  const first = points[0];
  const desc =
    `Value of deals won each month, ${first.long} to ${points[last].long}. ` +
    `Highest in ${points[top].long} at ${money(max)}. ${points[last].long} so far: ${money(points[last].value)}.`;

  return (
    <ChartPanel
      title="Revenue won by month"
      sub="Value of deals won, by close date"
      className="span-7"
      table={
        <ChartTable
          caption="Revenue won by month"
          headings={["Month", "Revenue won"]}
          rows={points.map((p) => ({
            key: p.month,
            cells: [`${p.long}${p.partial ? " so far" : ""}`, money(p.value)],
          }))}
        />
      }
    >
      <div className="chart" data-testid="revenue-chart">
        <ComposedChart
          data={points}
          responsive
          style={{ width: "100%", height: "100%" }}
          margin={{ top: 24, right: 60, bottom: 4, left: 4 }}
          title="Revenue won by month"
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
            tickFormatter={shortMoney} tickLine={false} axisLine={false} width={56} tick={AXIS} />
          <Tooltip
            cursor={{ stroke: MIST, strokeWidth: 24, strokeOpacity: 0.6 }}
            isAnimationActive={false}
            content={(props) => <MonthTooltip {...props} figure={(p) => `${money(p.value)} won`} />}
          />
          <Area dataKey="value" type="linear" fill={SEA} fillOpacity={0.1} stroke="none" {...animate()} />
          <Line
            dataKey="value"
            type="linear"
            stroke={SEA}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            dot={{ r: 5, fill: SEA, stroke: "#fff", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: SEA, stroke: "#fff", strokeWidth: 2 }}
            {...animate()}
          >
            {/* Direct labels on the highest month and the latest one only (7.6). */}
            <LabelList
              dataKey="value"
              content={({ x, y, value, index }) =>
                index === top || index === last ? (
                  <text
                    x={Number(x) + (index === last && index !== top ? 12 : 0)}
                    y={Number(y) + (index === last && index !== top ? 4 : -14)}
                    textAnchor={index === last && index !== top ? "start" : "middle"}
                    {...LABEL}
                  >
                    {shortMoney(Number(value))}
                  </text>
                ) : null
              }
            />
          </Line>
        </ComposedChart>
      </div>
    </ChartPanel>
  );
}
