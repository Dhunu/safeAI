import raw from "../data/service-usage.json";
import { prepareUsage } from "./usage";

export const dataset = prepareUsage(raw);
