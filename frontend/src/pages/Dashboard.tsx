import { useDashboard } from "../api/queries";
import { useTitle } from "../components/PageHead";
import { DealsWonChart } from "../dashboard/DealsWonChart";
import { FollowUps } from "../dashboard/FollowUps";
import { Funnel } from "../dashboard/Funnel";
import { RecentActivity } from "../dashboard/RecentActivity";
import { RevenueChart } from "../dashboard/RevenueChart";
import { Tiles } from "../dashboard/Tiles";
import { monthPoints } from "../lib/chartData";
import { longDate } from "../lib/format";

export function DashboardPage() {
  useTitle("Dashboard");
  const dashboard = useDashboard();
  const d = dashboard.data;
  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        {d && <p className="dateline">{longDate(d.today)}</p>}
      </div>
      {!d ? (
        <p className="loading">Loading…</p>
      ) : (
        <div className="grid">
          <Tiles tiles={d.tiles} today={d.today} />
          <RevenueChart points={monthPoints(d.months, d.today)} />
          <DealsWonChart points={monthPoints(d.months, d.today)} />
          <Funnel funnel={d.funnel} />
          <FollowUps items={d.follow_ups} today={d.today} />
          <RecentActivity items={d.recent} />
        </div>
      )}
    </>
  );
}
