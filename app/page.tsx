import { UsageDashboard } from "../components/usage-dashboard";
import { dataset } from "../lib/dataset";
import { usageReport } from "../lib/usage";

export default function Home() {
  return <UsageDashboard initialReport={usageReport(dataset, null)} />;
}
