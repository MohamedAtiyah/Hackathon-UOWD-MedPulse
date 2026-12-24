// Pure: admit form fields → POST /api/patients body. The API schema in patients.ts stays the authority.
export const VITAL_KEYS = ["hr", "sbp", "dbp", "spo2", "temp", "wbc", "lactate"] as const;

export function admitBody(get: (key: string) => string) {
  const str = (k: string) => get(k).trim();
  const list = (k: string, sep: RegExp) => str(k).split(sep).map((s) => s.trim()).filter(Boolean);
  return {
    name: str("name"),
    age: Number(str("age")),
    gender: str("gender"),
    bloodType: str("bloodType"),
    chronicConditions: list("chronicConditions", /,/),
    findings: list("findings", /\n/),
    // A blank vital is omitted, never sent as 0.
    vitals: Object.fromEntries(VITAL_KEYS.filter((k) => str(k)).map((k) => [k, Number(str(k))])),
  };
}
