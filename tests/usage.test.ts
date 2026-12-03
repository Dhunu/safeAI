import { strict as assert } from "node:assert";
import { test } from "node:test";
import { prepareUsage, usageReport } from "../lib/usage.ts";
import type { UsageRow } from "../lib/usage.ts";

const row: UsageRow = {
  date: "2026-10-12", service: "payments-api", region: "ap-south-1",
  requests: 1000, errors: 10, p95_ms: 167, cost_usd: 92.04
};

test("exact duplicates are removed and the error rate is weighted by traffic", () => {
  const later = { ...row, date: "2026-10-13", requests: 100, errors: 5 };
  const data = prepareUsage([row, { ...row }, later]);
  assert.deepEqual(usageReport(data, null).totals, { requests: 1100, errors: 15, errorRate: 15 / 1100 });
  assert.deepEqual(data.notes.map(note => note.kind), ["duplicate"]);
});

test("case variants share a service and conflicting rows are excluded", () => {
  const data = prepareUsage([row, { ...row, service: "Payments-API", requests: 400 }]);
  assert.deepEqual(data.services, ["payments-api"]);
  assert.equal(usageReport(data, "payments-api").totals.errorRate, null);
  assert.equal(data.rows.length, 0);
  assert.ok(data.notes.some(note => note.kind === "conflict"));
});
