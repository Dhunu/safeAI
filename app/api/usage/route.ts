import { dataset } from "../../../lib/dataset";
import { usageReport } from "../../../lib/usage";

export function GET(request: Request) {
  const service = new URL(request.url).searchParams.get("service");
  if (service !== null && !dataset.services.includes(service)) {
    return Response.json({ error: "Unknown service." }, { status: 400 });
  }

  return Response.json(usageReport(dataset, service));
}
