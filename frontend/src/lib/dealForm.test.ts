import { describe, expect, it } from "vitest";
import { applyStageChange, probabilityLocked } from "./dealForm";

const TODAY = "2026-12-17";

describe("deal form stage rules", () => {
  it("fills in the new stage's probability", () => {
    const next = applyStageChange({ stage: "new", probability: "5", close_date: "" }, "proposal", TODAY);
    expect(next).toEqual({ stage: "proposal", probability: "40", close_date: "" });
  });

  it("keeps a probability typed by hand until the stage changes again", () => {
    let fields = applyStageChange({ stage: "new", probability: "5", close_date: "" }, "proposal", TODAY);
    fields = { ...fields, probability: "55" };
    expect(applyStageChange(fields, "proposal", TODAY).probability).toBe("55");
    expect(applyStageChange(fields, "negotiation", TODAY).probability).toBe("70");
  });

  it("fills in today and locks the probability for Won and Lost", () => {
    const won = applyStageChange({ stage: "proposal", probability: "33", close_date: "2027-02-01" }, "won", TODAY);
    expect(won).toEqual({ stage: "won", probability: "100", close_date: TODAY });
    expect(probabilityLocked("won")).toBe(true);
    const lost = applyStageChange({ stage: "new", probability: "5", close_date: "" }, "lost", TODAY);
    expect(lost).toEqual({ stage: "lost", probability: "0", close_date: TODAY });
    expect(probabilityLocked("lost")).toBe(true);
  });

  it("fills in today's date again from Won to Lost", () => {
    const next = applyStageChange({ stage: "won", probability: "100", close_date: "2026-11-02" }, "lost", TODAY);
    expect(next.close_date).toBe(TODAY);
  });

  it("unlocks the probability and keeps the date when reopened", () => {
    const next = applyStageChange({ stage: "won", probability: "100", close_date: "2026-11-02" }, "qualified", TODAY);
    expect(next).toEqual({ stage: "qualified", probability: "20", close_date: "2026-11-02" });
    expect(probabilityLocked("qualified")).toBe(false);
  });
});
