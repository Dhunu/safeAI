"use client";

import { useEffect, useRef, useState } from "react";
import type { UsageReport } from "../lib/usage";

const count = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const year = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: "UTC" });

const noteLabels = {
  "normalized-name": "Service name normalized",
  duplicate: "Exact duplicate removed",
  conflict: "Conflicting records excluded",
  "missing-latency": "Daily p95 latency unavailable",
  "unverified-cost": "Negative cost marked unverified",
  "missing-day": "No record for this day"
} satisfies Record<UsageReport["notes"][number]["kind"], string>;

function formatRate(value: number | null) {
  return value === null ? "—" : percent.format(value);
}

export function UsageDashboard({ initialReport }: { initialReport: UsageReport }) {
  const [report, setReport] = useState(initialReport);
  const [selection, setSelection] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function selectService(service: string) {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setSelection(service);
    setPending(true);
    setError(false);

    try {
      const query = service ? "?" + new URLSearchParams({ service }) : "";
      const response = await fetch("/api/usage" + query, { signal: controller.signal });
      if (!response.ok) throw new Error("Unable to load usage");
      const nextReport: UsageReport = await response.json();
      if (!controller.signal.aborted) setReport(nextReport);
    } catch {
      if (!controller.signal.aborted) {
        setSelection(report.service ?? "");
        setError(true);
      }
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const { start, end } = report.dateRange;
  const scope = report.service ?? "All services";
  const dates = start && end ? `${day.format(new Date(start))} – ${day.format(new Date(end))}, ${year.format(new Date(end))}` : "No dates available";
  const gapCount = report.notes.filter(note => note.kind === "conflict" || note.kind === "missing-day").length;

  return (
    <>
      <header className="masthead">
        <div className="shell masthead-inner">
          <div className="brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span> Service operations</div>
          <span className="period">{dates}</span>
        </div>
      </header>
      <main className="shell">
        <div className="page-heading">
          <div><h1>Service usage</h1><p>Monitor traffic and identify where errors are concentrated.</p></div>
          <label className="service-control">
            Service
            <select value={selection} onChange={event => void selectService(event.target.value)}>
              <option value="">All services</option>
              {report.services.map(service => <option key={service} value={service}>{service}</option>)}
            </select>
          </label>
        </div>

        <div className="status" role="status">{pending ? "Loading service usage…" : ""}</div>
        {error && <p className="error" role="alert">Couldn’t load that view. The previous results are still shown. Try selecting the service again.</p>}

        <div aria-busy={pending}>
          <section className="metrics" aria-label={`${scope} summary`}>
            <article><h2>Total requests</h2><p>{count.format(report.totals.requests)}</p></article>
            <article><h2>Total errors</h2><p>{count.format(report.totals.errors)}</p></article>
            <article className="rate-card"><h2>Error rate</h2><p>{formatRate(report.totals.errorRate)}</p><small>Errors ÷ requests</small></article>
          </section>

          {report.notes.length > 0 && (
            <details className="quality" key={scope}>
              <summary>
                <span>Data quality</span>
                <span className="quality-meta">{gapCount > 0 ? `${gapCount} coverage gaps · ` : ""}{report.notes.length} notes</span>
              </summary>
              <ul>
                {report.notes.map(note => (
                  <li key={`${note.date}/${note.service}/${note.kind}`}>
                    <time dateTime={note.date}>{day.format(new Date(note.date))}</time>
                    <span>{note.service}</span>
                    <span>{noteLabels[note.kind]}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <section className="breakdown" aria-labelledby="breakdown-title">
            <div className="table-heading">
              <h2 id="breakdown-title">{report.service ? `${report.service} daily usage` : "Service breakdown"}</h2>
              <span>{report.service ? `${report.rows.length} records` : `${report.byService.length} services · ranked by errors`}</span>
            </div>
            {report.rows.length === 0 ? <p className="empty">No usable records for this view.</p> : (
              <div className="scroll-table" tabIndex={0} role="region" aria-labelledby="breakdown-title">
                {report.service ? (
                  <table>
                    <thead><tr><th scope="col">Date</th><th scope="col">Region</th><th scope="col">Requests</th><th scope="col">Errors</th><th scope="col">Error rate</th><th scope="col">Daily p95</th></tr></thead>
                    <tbody>
                      {report.rows.map(row => (
                        <tr key={`${row.date}/${row.region}`}>
                          <th scope="row"><time dateTime={row.date}>{day.format(new Date(row.date))}</time></th>
                          <td>{row.region}</td><td>{count.format(row.requests)}</td><td>{count.format(row.errors)}</td>
                          <td>{formatRate(row.requests ? row.errors / row.requests : null)}</td>
                          <td>{row.p95_ms === null ? "Unavailable" : `${row.p95_ms} ms`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table>
                    <thead><tr><th scope="col">Service</th><th scope="col">Requests</th><th scope="col" aria-sort="descending">Errors ↓</th><th scope="col">Error rate</th></tr></thead>
                    <tbody>
                      {report.byService.map(row => (
                        <tr key={row.service}>
                          <th scope="row"><button className="service-link" onClick={() => void selectService(row.service)}>{row.service}</button></th>
                          <td>{count.format(row.requests)}</td><td>{count.format(row.errors)}</td><td>{formatRate(row.errorRate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
