import { v } from "convex/values";
import { internalQuery, query } from "./_generated/server";
import { getAuthenticatedUser, getEffectiveUser } from "./_helpers";

// ===== Internal queries (used by auth actions) =====

export const getUserByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    return await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
  },
});

export const getUserById = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    return await ctx.db.get(userId);
  },
});

export const getEmailVerification = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    // Get the most recent verification for this email
    const verifications = await ctx.db
      .query("emailVerifications")
      .withIndex("by_email", (q) => q.eq("email", email))
      .collect();
    // Return the most recent one
    return verifications.sort((a, b) => b._creationTime - a._creationTime)[0] || null;
  },
});

export const getResetToken = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    return await ctx.db
      .query("passwordResetTokens")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
  },
});

export const getSession = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    return await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
  },
});

// ===== Public queries =====

export const getUser = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    try {
      const { user, effectiveUser, isImpersonating } = await getEffectiveUser(
        ctx,
        token
      );

      const { password: _, ...userWithoutPassword } = effectiveUser;

      if (isImpersonating) {
        return {
          ...userWithoutPassword,
          isImpersonating: true,
          realAdminId: user._id,
        };
      }

      return userWithoutPassword;
    } catch {
      return null;
    }
  },
});
