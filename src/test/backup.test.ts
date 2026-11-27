import { beforeEach, describe, expect, it } from "vitest";
import { exportBackup, importBackup, readData, writeData } from "@/lib/store";

beforeEach(() => localStorage.clear());

describe("backup", () => {
  it("restores exactly what was exported", () => {
    writeData((d) => { d.display_name = "Mariana"; d.journal.push({ id: "j1", body: "oi", mood: "🌟", created_at: "2026-11-27T10:00:00Z" }); });
    const backup = exportBackup();
    localStorage.clear();
    expect(readData().display_name).toBe("");
    importBackup(backup);
    expect(readData().display_name).toBe("Mariana");
    expect(readData().journal).toHaveLength(1);
  });

  it("rejects files that are not a backup and keeps current data", () => {
    writeData((d) => { d.display_name = "Mariana"; });
    expect(() => importBackup("não é json")).toThrow();
    expect(() => importBackup(JSON.stringify({ foo: 1 }))).toThrow();
    expect(readData().display_name).toBe("Mariana");
  });
});
