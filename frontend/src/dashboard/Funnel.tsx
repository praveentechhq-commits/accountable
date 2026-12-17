// The sales funnel (6.4): one centered bar per stage, New to Won, each in its stage's color, with
// the value and number of deals printed beside it.
import * as Tip from "@radix-ui/react-tooltip";
import type { Dashboard } from "../api/types";
import { ChartPanel, ChartTable } from "../components/ChartPanel";
import { funnelRows } from "../lib/chartData";
import { money, shortMoney } from "../lib/format";
import { STAGE } from "../lib/stages";

export function Funnel({ funnel }: { funnel: Dashboard["funnel"] }) {
  const rows = funnelRows(funnel);
  const describe = (r: (typeof rows)[number]) =>
    `${STAGE[r.stage].name} or further along: ${money(r.value)}, ${r.count} ${r.count === 1 ? "deal" : "deals"}`;
  return (
    <ChartPanel
      title="Sales funnel"
      sub="Value of open and won deals at each stage or further along. Lost deals are left out."
      className="span-12"
      table={
        <ChartTable
          caption="Sales funnel"
          headings={["Stage", "Value", "Deals"]}
          rows={rows.map((r) => ({
            key: r.stage,
            cells: [`${STAGE[r.stage].name} or further along`, money(r.value), r.count],
          }))}
        />
      }
    >
      <Tip.Provider delayDuration={0}>
        <div className="funnel" data-testid="funnel">
          <span className="f-head">Stage</span>
          <span aria-hidden />
          <span className="f-head is-num">Value</span>
          <span className="f-head is-num">Deals</span>
          {rows.map((r) => (
            <div key={r.stage} className="f-row" data-stage={r.stage} style={{ display: "contents" }}>
              <span className="f-name">
                <span className="dot" style={{ background: STAGE[r.stage].color }} aria-hidden />
                {STAGE[r.stage].name}
              </span>
              <Tip.Root>
                <Tip.Trigger asChild>
                  <span className="f-track" tabIndex={0} role="img" aria-label={describe(r)}>
                    <span className="f-bar" style={{ width: `${r.width}%`, background: STAGE[r.stage].color }} />
                  </span>
                </Tip.Trigger>
                <Tip.Portal>
                  <Tip.Content className="tooltip" side="top" sideOffset={6}>
                    <b>{STAGE[r.stage].name} or further along</b>
                    <br />
                    {money(r.value)} · {r.count} {r.count === 1 ? "deal" : "deals"}
                  </Tip.Content>
                </Tip.Portal>
              </Tip.Root>
              <span className="f-value">{shortMoney(r.value)}</span>
              <span className="f-count">{r.count}</span>
            </div>
          ))}
        </div>
      </Tip.Provider>
    </ChartPanel>
  );
}
