export type UsageRow = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
};

type QualityNote = {
  date: string;
  service: string;
  kind: "normalized-name" | "duplicate" | "conflict" | "missing-latency" | "unverified-cost" | "missing-day";
};

export function prepareUsage(input: UsageRow[]) {
  const groups = new Map<string, UsageRow[]>();
  const notes: QualityNote[] = [];
  const services = [...new Set(input.map(row => row.service.trim().toLowerCase()))].sort();
  const dates = [...new Set(input.map(row => row.date))].sort();
  const observedDays = new Set<string>();

  for (const source of input) {
    const service = source.service.trim().toLowerCase();
    if (service !== source.service) notes.push({ date: source.date, service, kind: "normalized-name" });

    const row = { ...source, service };
    observedDays.add(JSON.stringify([row.date, service]));
    const key = JSON.stringify([row.date, service, row.region]);
    const group = groups.get(key) ?? [];
    const duplicate = group.some(other =>
      other.requests === row.requests && other.errors === row.errors &&
      other.p95_ms === row.p95_ms && other.cost_usd === row.cost_usd
    );
    if (duplicate) {
      notes.push({ date: row.date, service, kind: "duplicate" });
    } else {
      group.push(row);
      groups.set(key, group);
    }
  }

  const rows: UsageRow[] = [];
  for (const group of groups.values()) {
    const [row] = group;
    const { date, service } = row;
    if (group.length > 1) {
      notes.push({ date, service, kind: "conflict" });
      continue;
    }

    if (row.p95_ms === null) notes.push({ date, service, kind: "missing-latency" });
    if (row.cost_usd !== null && row.cost_usd < 0) {
      notes.push({ date, service, kind: "unverified-cost" });
      rows.push({ ...row, cost_usd: null });
    } else {
      rows.push(row);
    }
  }

  for (const service of services) {
    for (const date of dates) {
      if (!observedDays.has(JSON.stringify([date, service]))) {
        notes.push({ date, service, kind: "missing-day" });
      }
    }
  }

  rows.sort((a, b) => b.date.localeCompare(a.date) || a.service.localeCompare(b.service) || a.region.localeCompare(b.region));
  notes.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  return { rows, notes, services, dates };
}

export function summarize(rows: UsageRow[]) {
  const totals = rows.reduce(
    (sum, row) => ({ requests: sum.requests + row.requests, errors: sum.errors + row.errors }),
    { requests: 0, errors: 0 }
  );
  return { ...totals, errorRate: totals.requests > 0 ? totals.errors / totals.requests : null };
}

export function usageReport(dataset: ReturnType<typeof prepareUsage>, service: string | null) {
  const rows = service ? dataset.rows.filter(row => row.service === service) : dataset.rows;
  const groups = new Map<string, UsageRow[]>();
  for (const row of rows) {
    const group = groups.get(row.service) ?? [];
    group.push(row);
    groups.set(row.service, group);
  }

  const byService = [...groups].map(([name, records]) => ({
    service: name,
    ...summarize(records)
  })).sort((a, b) => b.errors - a.errors || a.service.localeCompare(b.service));

  return {
    services: dataset.services,
    service,
    dateRange: { start: dataset.dates.at(0) ?? null, end: dataset.dates.at(-1) ?? null },
    totals: summarize(rows),
    byService,
    rows,
    notes: service ? dataset.notes.filter(note => note.service === service) : dataset.notes
  };
}

export type UsageReport = ReturnType<typeof usageReport>;
