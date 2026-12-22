import { describe, expect, it } from "vitest";
import { can } from "../src/lib/access";

describe("permission rules", () => {
  it("owner can do everything", () => {
    expect(can.viewRecords("OWNER")).toBe(true);
    expect(can.viewReminders("OWNER")).toBe(true);
    expect(can.edit("OWNER")).toBe(true);
    expect(can.manageCircle("OWNER")).toBe(true);
  });
  it("VIEW_RECORDS caregiver sees records only, cannot edit", () => {
    expect(can.viewRecords("VIEW_RECORDS")).toBe(true);
    expect(can.viewReminders("VIEW_RECORDS")).toBe(false);
    expect(can.edit("VIEW_RECORDS")).toBe(false);
    expect(can.manageCircle("VIEW_RECORDS")).toBe(false);
  });
  it("VIEW_REMINDERS caregiver sees reminders only, cannot edit", () => {
    expect(can.viewRecords("VIEW_REMINDERS")).toBe(false);
    expect(can.viewReminders("VIEW_REMINDERS")).toBe(true);
    expect(can.edit("VIEW_REMINDERS")).toBe(false);
  });
  it("FULL_ACCESS caregiver can view & edit but never manage the circle", () => {
    expect(can.viewRecords("FULL_ACCESS")).toBe(true);
    expect(can.viewReminders("FULL_ACCESS")).toBe(true);
    expect(can.edit("FULL_ACCESS")).toBe(true);
    expect(can.manageCircle("FULL_ACCESS")).toBe(false);
  });
});
