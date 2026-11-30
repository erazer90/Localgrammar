import { createHash } from "node:crypto";

export function reviewFindings(candidates, words, decisions = []) {
  const byId = new Map();
  for (const { id, falseAlarm, note } of decisions) {
    if (byId.has(id) || (falseAlarm !== null && typeof falseAlarm !== "boolean")
        || (note !== undefined && typeof note !== "string")) {
      throw new Error(`Invalid review decision for ${id}`);
    }
    byId.set(id, { falseAlarm, note });
  }

  const findings = candidates.map(candidate => {
    const id = createHash("sha256").update(JSON.stringify(candidate)).digest("hex");
    const decision = byId.get(id);
    byId.delete(id);
    return { id, ...candidate, falseAlarm: decision?.falseAlarm ?? null, note: decision?.note };
  });
  if (byId.size) throw new Error("Review contains findings absent from this run. Export a fresh review.");

  const pending = findings.filter(finding => finding.falseAlarm === null).length;
  const falseAlarms = findings.filter(finding => finding.falseAlarm === true).length;
  return {
    findings,
    metrics: {
      candidates: findings.length,
      pending,
      falseAlarms,
      falseAlarmsPerThousandWords: pending === 0 && words > 0 ? falseAlarms * 1000 / words : null
    }
  };
}
