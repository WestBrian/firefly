import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.daily(
  "refresh stock catalog",
  { hourUTC: 7, minuteUTC: 0 },
  internal.stockSync.refreshDaily,
);

export default crons;
