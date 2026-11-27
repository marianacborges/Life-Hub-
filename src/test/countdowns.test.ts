import { describe, expect, it } from "vitest";
import { buildCountdowns, removeCountdown, upsertCountdown } from "@/lib/countdowns";
import type { StoredData } from "@/lib/store";

function data(): StoredData {
  return { period: { start_date: "2026-01-01", end_date: "2026-12-31" }, areas: [], display_name: "", goals: [
    { id: "g1", title: "A", description: "", area: "saude", countdown_id: null, due_date: null, original_due_date: null, status: "concluida", paused_at: null, created_at: "", updated_at: "" },
  ], steps: [{ id: "s1", goal_id: "g1", title: "x", done: true, done_at: "2026-02-01", position: 0, created_at: "" }], habits: [], logs: [], journal: [], reminders: null };
}

describe("contagens", () => {
  it("rejeita fim antes do início", () => {
    expect(() => upsertCountdown(data(), { label: "Viagem", start_date: "2026-05-10", end_date: "2026-05-01", token: "ciano" })).toThrow();
  });
  it("apagar contagem preserva metas e etapas", () => {
    const d = data();
    const id = upsertCountdown(d, { label: "Prova", start_date: "2026-01-01", end_date: "2026-06-01", token: "ciano" });
    d.goals[0]!.countdown_id = id;
    removeCountdown(d, id);
    expect(d.countdowns).toHaveLength(0);
    expect(d.goals).toHaveLength(1);
    expect(d.goals[0]!.countdown_id).toBeNull();
    expect(d.steps[0]!.done).toBe(true);
  });
  it("conta metas ligadas concluídas e dias restantes", () => {
    const d = data();
    const id = upsertCountdown(d, { label: "Prova", start_date: "2026-01-01", end_date: "2026-01-11", token: "ciano" });
    d.goals[0]!.countdown_id = id;
    const [c] = buildCountdowns(d, new Date(2026, 0, 6, 12));
    expect(c).toMatchObject({ goalsTotal: 1, goalsDone: 1, daysLeft: 5, ended: false });
  });
  it("dados antigos sem contagens", () => {
    const d = data(); delete d.countdowns;
    expect(buildCountdowns(d)).toEqual([]);
  });
});
