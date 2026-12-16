import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { isLocalDeployment } from "./deployment";

const crons = cronJobs();

if (!isLocalDeployment) {
  crons.daily(
    "refresh stock catalog",
    { hourUTC: 7, minuteUTC: 0 },
    internal.stockSync.sync,
    { refresh: true },
  );
}

export default crons;
