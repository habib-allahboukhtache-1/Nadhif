export type NadhifErrorCode =
  | "RATE_LIMITED"
  | "AUTH_REQUIRED"
  | "LOCATION_INVALID"
  | "ACCURACY_INVALID"
  | "PHOTO_NOT_OWNED"
  | "PHOTO_NOT_FOUND"
  | "DETECTIONS_INVALID"
  | "SITE_NOT_FOUND"
  | "SITE_NOT_OPEN"
  | "REPORT_NOT_FOUND"
  | "CLAIM_LIMIT"
  | "ALREADY_CLAIMED"
  | "CANNOT_CONFIRM_OWN_REPORT"
  | "CANNOT_FLAG_OWN_REPORT"
  | "FORBIDDEN"
  | "NOT_OWNER"
  | "NETWORK"
  | "UNKNOWN";

const KNOWN_CODES: NadhifErrorCode[] = [
  "RATE_LIMITED",
  "AUTH_REQUIRED",
  "LOCATION_INVALID",
  "ACCURACY_INVALID",
  "PHOTO_NOT_OWNED",
  "PHOTO_NOT_FOUND",
  "DETECTIONS_INVALID",
  "SITE_NOT_FOUND",
  "SITE_NOT_OPEN",
  "REPORT_NOT_FOUND",
  "CLAIM_LIMIT",
  "ALREADY_CLAIMED",
  "CANNOT_CONFIRM_OWN_REPORT",
  "CANNOT_FLAG_OWN_REPORT",
  "FORBIDDEN",
  "NOT_OWNER",
];

/** Extracts the machine-readable prefix from an RPC error message. */
export function errorCodeFromMessage(message: string): NadhifErrorCode {
  const prefix = message.split(":")[0]?.trim().toUpperCase() ?? "";
  const match = KNOWN_CODES.find((code) => code === prefix);
  if (match) return match;
  if (/fetch|network|failed to fetch/i.test(message)) return "NETWORK";
  return "UNKNOWN";
}
