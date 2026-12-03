# Service usage dashboard

A daily operations view for eight services. It shows where errors are concentrated and lets an operations lead drill into daily records for a service.

## Run locally

Requires Node.js 22.18 or newer. Install dependencies with `npm ci`, then start both the dashboard and API with:

```sh
npm run dev
```

Open http://localhost:3000. Run the data tests with `npm test`. For a production build, run `npm run build` followed by `npm start`.

## How it works

- `app/page.tsx` renders the initial all-services view. The service selector fetches updated results from the same app.
- `GET /api/usage` returns the available services, date range, totals, per-service summaries, daily records, and data-quality notes. Pass `?service=search` to filter. Unknown services return HTTP 400.
- `lib/usage.ts` contains the shared data handling. Error rate is total errors divided by total requests in the selected scope. The service table is sorted by error count.

## Data handling

The original dataset in `data/service-usage.json` covers October 1–30, 2026.

| Source issue | Handling |
| --- | --- |
| Duplicate `payments-api` row on October 12 | Keep one copy. |
| Mixed-case service name and conflicting `payments-api` records on October 19 | Normalize the service name and exclude both conflicting records from totals. |
| Missing `web-gateway` record on October 19 | Show a coverage gap. The missing day does not contribute zero-valued traffic. |
| Missing daily p95 for two rows | Show latency as unavailable and retain traffic and errors. |
| Negative `search` cost on October 9 | Mark the cost as unverified and retain the other metrics. |

With more time, I’d surface the week-over-week change in error rate and show the coverage of both comparison windows alongside it.
