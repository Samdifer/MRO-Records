import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

export const createUser = internalMutation({
  args: {
    password: v.string(),
    fullName: v.string(),
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    emailVerified: v.boolean(),
    verifiedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("users", {
      ...args,
      billable: true,
      onboardingCompleted: false,
      skipOnboardingTour: false,
    });
  },
});

export const createVerification = internalMutation({
  args: {
    email: v.string(),
    code: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, { email, code, expiresAt }) => {
    return await ctx.db.insert("emailVerifications", {
      email,
      code,
      expiresAt,
      verified: false,
    });
  },
});

export const createSession = internalMutation({
  args: {
    userId: v.id("users"),
    token: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("sessions", args);
  },
});

export const deleteSession = internalMutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (session) {
      await ctx.db.delete(session._id);
    }
  },
});

export const markEmailVerified = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    // Mark verification as verified
    const verifications = await ctx.db
      .query("emailVerifications")
      .withIndex("by_email", (q) => q.eq("email", email))
      .take(10);
    for (const verification of verifications) {
      await ctx.db.patch(verification._id, { verified: true });
    }

    // Mark user as verified
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (user) {
      await ctx.db.patch(user._id, {
        emailVerified: true,
        verifiedAt: Date.now(),
      });
    }
  },
});

export const updateUserPassword = internalMutation({
  args: {
    userId: v.id("users"),
    password: v.string(),
  },
  handler: async (ctx, { userId, password }) => {
    await ctx.db.patch(userId, { password });
  },
});

export const createResetToken = internalMutation({
  args: {
    userId: v.id("users"),
    token: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("passwordResetTokens", args);
  },
});

export const deleteResetToken = internalMutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const resetToken = await ctx.db
      .query("passwordResetTokens")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (resetToken) {
      await ctx.db.delete(resetToken._id);
    }
  },
});

export const updateSessionImpersonation = internalMutation({
  args: {
    token: v.string(),
    impersonatedUserId: v.optional(v.id("users")),
  },
  handler: async (ctx, { token, impersonatedUserId }) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (session) {
      await ctx.db.patch(session._id, { impersonatedUserId });
    }
  },
});
