import { internalMutation } from "./_generated/server";

export const cleanupExpiredVerifications = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const verifications = await ctx.db.query("emailVerifications").take(500);

    let deleted = 0;
    for (const v of verifications) {
      if (v.expiresAt < now && !v.verified) {
        await ctx.db.delete(v._id);
        deleted++;
      }
    }

    if (deleted > 0) {
      console.log(`Cleaned up ${deleted} expired email verifications`);
    }
  },
});

export const cleanupExpiredSessions = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const sessions = await ctx.db.query("sessions").take(500);

    let deleted = 0;
    for (const session of sessions) {
      if (session.expiresAt < now) {
        await ctx.db.delete(session._id);
        deleted++;
      }
    }

    if (deleted > 0) {
      console.log(`Cleaned up ${deleted} expired sessions`);
    }
  },
});

export const cleanupExpiredResetTokens = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const tokens = await ctx.db.query("passwordResetTokens").take(500);

    let deleted = 0;
    for (const token of tokens) {
      if (token.expiresAt < now) {
        await ctx.db.delete(token._id);
        deleted++;
      }
    }

    if (deleted > 0) {
      console.log(`Cleaned up ${deleted} expired reset tokens`);
    }
  },
});
