import type { Permission } from "./constants";

export type Access = "OWNER" | Permission;

/** Pure permission rules — unit tested in tests/permissions.test.ts */
export const can = {
  viewRecords: (a: Access) => a === "OWNER" || a === "FULL_ACCESS" || a === "VIEW_RECORDS",
  viewReminders: (a: Access) => a === "OWNER" || a === "FULL_ACCESS" || a === "VIEW_REMINDERS",
  edit: (a: Access) => a === "OWNER" || a === "FULL_ACCESS",
  manageCircle: (a: Access) => a === "OWNER",
};
