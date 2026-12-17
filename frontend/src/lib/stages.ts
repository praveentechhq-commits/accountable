// Each stage's name, order, color, tint and probability (spec 7.3). The same table as rules.py.
import type { Stage, Status } from "../api/types";

export type StageInfo = {
  key: Stage;
  name: string;
  color: string;
  tint: string;
  probability: number;
  open: boolean;
};

export const STAGES: StageInfo[] = [
  { key: "new", name: "New", color: "#F78C6B", tint: "#FEEAE4", probability: 5, open: true },
  { key: "qualified", name: "Qualified", color: "#118AB2", tint: "#D4EAF1", probability: 20, open: true },
  { key: "proposal", name: "Proposal", color: "#FFC145", tint: "#FFF4DE", probability: 40, open: true },
  { key: "negotiation", name: "Negotiation", color: "#EF476F", tint: "#FCDEE5", probability: 70, open: true },
  { key: "won", name: "Won", color: "#06D6A0", tint: "#D2F8EE", probability: 100, open: false },
  { key: "lost", name: "Lost", color: "#8FA3AA", tint: "#EBEEF0", probability: 0, open: false },
];

export const STAGE: Record<Stage, StageInfo> = Object.fromEntries(
  STAGES.map((s) => [s.key, s]),
) as Record<Stage, StageInfo>;

export const isOpen = (stage: Stage): boolean => STAGE[stage].open;

export const STATUSES: { key: Status; name: string; plural: string; color: string; tint: string }[] = [
  { key: "lead", name: "Lead", plural: "Leads", color: "#FFC145", tint: "#FFF4DE" },
  { key: "qualified", name: "Qualified", plural: "Qualified", color: "#118AB2", tint: "#D4EAF1" },
  { key: "customer", name: "Customer", plural: "Customers", color: "#06D6A0", tint: "#D2F8EE" },
];

export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.key, s])) as Record<
  Status,
  (typeof STATUSES)[number]
>;
