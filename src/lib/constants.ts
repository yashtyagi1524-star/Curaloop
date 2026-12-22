export const ROLES = ["PATIENT", "CAREGIVER"] as const;
export type Role = (typeof ROLES)[number];

export const DOC_CATEGORIES = {
  LAB_REPORT: "Lab Report",
  PRESCRIPTION: "Prescription",
  DISCHARGE_SUMMARY: "Discharge Summary",
  IMAGING: "Imaging Report",
  OTHER: "Other",
} as const;
export type DocCategory = keyof typeof DOC_CATEGORIES;
export const DOC_CATEGORY_KEYS = Object.keys(DOC_CATEGORIES) as [DocCategory, ...DocCategory[]];

export const PERMISSIONS = {
  VIEW_RECORDS: "View Records",
  VIEW_REMINDERS: "View Reminders",
  FULL_ACCESS: "Full Access",
} as const;
export type Permission = keyof typeof PERMISSIONS;
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as [Permission, ...Permission[]];

export const TIMELINE_TYPES = {
  DOCUMENT: "Document",
  LAB_TEST: "Lab Test",
  PRESCRIPTION: "Prescription",
  APPOINTMENT: "Appointment",
  MEDICATION: "Medication",
  OTHER: "Other",
} as const;
export type TimelineType = keyof typeof TIMELINE_TYPES;

// 4 MB: Vercel serverless functions reject request bodies over 4.5 MB.
export const MAX_UPLOAD_MB = 4;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
export const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png"] as const;

export const DISCLAIMER =
  "CuraLoop AI provides health information organization and education only. It does not provide medical diagnosis, treatment, or prescription. Always consult a qualified healthcare professional for medical advice.";
