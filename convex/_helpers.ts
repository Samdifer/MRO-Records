import { QueryCtx, MutationCtx } from "./_generated/server";
import { Doc, Id } from "./_generated/dataModel";
import { ConvexError } from "convex/values";

/**
 * Get the authenticated user from a session token.
 * Replaces Express `isAuthenticated` middleware.
 */
export async function getAuthenticatedUser(
  ctx: QueryCtx | MutationCtx,
  sessionToken: string
): Promise<Doc<"users">> {
  if (!sessionToken) {
    throw new ConvexError("Not authenticated");
  }

  const session = await ctx.db
    .query("sessions")
    .withIndex("by_token", (q) => q.eq("token", sessionToken))
    .first();

  if (!session) {
    throw new ConvexError("Invalid session");
  }

  if (session.expiresAt < Date.now()) {
    throw new ConvexError("Session expired");
  }

  const user = await ctx.db.get(session.userId);
  if (!user) {
    throw new ConvexError("User not found");
  }

  return user;
}

/**
 * Require the authenticated user to be an admin.
 * Replaces Express `isAdmin` middleware.
 * Returns the real (non-impersonated) user.
 */
export async function requireAdmin(
  ctx: QueryCtx | MutationCtx,
  sessionToken: string
): Promise<Doc<"users">> {
  const user = await getAuthenticatedUser(ctx, sessionToken);
  if (user.role !== "admin") {
    throw new ConvexError("Forbidden: admin access required");
  }
  return user;
}

/**
 * Get the effective user (handles admin impersonation).
 * Replaces Express `setEffectiveUser` middleware.
 * Returns { user, effectiveUser, isImpersonating }.
 */
export async function getEffectiveUser(
  ctx: QueryCtx | MutationCtx,
  sessionToken: string
): Promise<{
  user: Doc<"users">;
  effectiveUser: Doc<"users">;
  isImpersonating: boolean;
}> {
  const user = await getAuthenticatedUser(ctx, sessionToken);

  const session = await ctx.db
    .query("sessions")
    .withIndex("by_token", (q) => q.eq("token", sessionToken))
    .first();

  if (session?.impersonatedUserId && user.role === "admin") {
    const impersonatedUser = await ctx.db.get(session.impersonatedUserId);
    if (impersonatedUser) {
      return {
        user,
        effectiveUser: impersonatedUser,
        isImpersonating: true,
      };
    }
  }

  return {
    user,
    effectiveUser: user,
    isImpersonating: false,
  };
}

/**
 * Check if a user can access a form (ownership or admin when not impersonating).
 */
export function canAccessForm(
  form: Doc<"workHistoryForms">,
  effectiveUserId: Id<"users">,
  realUser: Doc<"users">,
  isImpersonating: boolean
): boolean {
  if (form.userId === effectiveUserId) return true;
  if (realUser.role === "admin" && !isImpersonating) return true;
  return false;
}
