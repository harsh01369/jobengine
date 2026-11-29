import { createHash } from "crypto";

/**
 * Compute a deduplication hash for an opportunity based on title and company.
 * Normalizes inputs by lowercasing, stripping common suffixes, collapsing
 * whitespace, and removing special characters before hashing with MD5.
 */
export function computeDedupHash(title: string, company: string): string {
  const normalize = (s: string): string =>
    (s || "")
      .toLowerCase()
      .replace(/\b(ltd|inc|limited|llc|corp)\b/gi, "")
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();

  const input = `${normalize(title)}|${normalize(company)}`;
  return createHash("md5").update(input).digest("hex");
}
