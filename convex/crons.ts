import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Clean up expired email verifications every 10 minutes
crons.interval(
  "cleanup expired verifications",
  { minutes: 10 },
  internal.cronHandlers.cleanupExpiredVerifications
);

// Clean up expired sessions every hour
crons.interval(
  "cleanup expired sessions",
  { hours: 1 },
  internal.cronHandlers.cleanupExpiredSessions
);

// Clean up expired password reset tokens every hour
crons.interval(
  "cleanup expired reset tokens",
  { hours: 1 },
  internal.cronHandlers.cleanupExpiredResetTokens
);

export default crons;
