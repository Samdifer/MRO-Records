"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError } from "convex/values";
import {
  hashPassword,
  comparePasswords,
  generateSessionToken,
  generateVerificationCode,
  generateResetToken,
} from "./authHelpers";

const ALLOWED_DOMAINS = ["@elevate-mro.com", "@elevatejet.com", "@eag.aero"];
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const VERIFICATION_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes
const RESET_TOKEN_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

export const register = action({
  args: {
    fullName: v.string(),
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, { fullName, email, password }) => {
    const normalizedEmail = email.toLowerCase();

    // Validate email domain
    const isAllowedDomain = ALLOWED_DOMAINS.some((domain) =>
      normalizedEmail.endsWith(domain)
    );
    if (!isAllowedDomain) {
      throw new ConvexError(
        "Registration is limited to Elevate MRO, Elevate Jet, and EAG Aero email addresses."
      );
    }

    if (password.length < 8) {
      throw new ConvexError("Password must be at least 8 characters");
    }

    // Check for existing user
    const existingUser = await ctx.runQuery(
      internal.authQueries.getUserByEmail,
      { email: normalizedEmail }
    );
    if (existingUser) {
      throw new ConvexError("Email already exists");
    }

    // Hash password and create user
    const hashedPassword = await hashPassword(password);
    const userId = await ctx.runMutation(internal.authMutations.createUser, {
      password: hashedPassword,
      fullName,
      email: normalizedEmail,
      role: "user",
      emailVerified: false,
    });

    // Generate verification code
    const verificationCode = generateVerificationCode();
    await ctx.runMutation(internal.authMutations.createVerification, {
      email: normalizedEmail,
      code: verificationCode,
      expiresAt: Date.now() + VERIFICATION_EXPIRY_MS,
    });

    // Send verification email (fire and forget)
    try {
      await ctx.runAction(internal.email.sendVerificationEmail, {
        toEmail: normalizedEmail,
        verificationCode,
        fullName,
      });
    } catch (e) {
      console.error("Failed to send verification email:", e);
    }

    return {
      userId,
      message:
        "Registration successful. Please check your email for the verification code.",
    };
  },
});

export const login = action({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, { email, password }) => {
    const normalizedEmail = email.toLowerCase();

    const user = await ctx.runQuery(internal.authQueries.getUserByEmail, {
      email: normalizedEmail,
    });
    if (!user) {
      throw new ConvexError("Incorrect email or password");
    }

    const isValid = await comparePasswords(password, user.password);
    if (!isValid) {
      throw new ConvexError("Incorrect email or password");
    }

    if (!user.emailVerified) {
      throw new ConvexError({
        code: "EMAIL_NOT_VERIFIED",
        message:
          "Please verify your email address before logging in. Check your inbox for the verification code.",
      });
    }

    // Create session
    const token = generateSessionToken();
    await ctx.runMutation(internal.authMutations.createSession, {
      userId: user._id,
      token,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    const { password: _, ...userWithoutPassword } = user;
    return {
      token,
      user: userWithoutPassword,
    };
  },
});

export const logout = action({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await ctx.runMutation(internal.authMutations.deleteSession, { token });
    return { success: true };
  },
});

export const verifyEmail = action({
  args: {
    email: v.string(),
    code: v.string(),
  },
  handler: async (ctx, { email, code }) => {
    const normalizedEmail = email.toLowerCase();

    const verification = await ctx.runQuery(
      internal.authQueries.getEmailVerification,
      { email: normalizedEmail }
    );

    if (!verification) {
      throw new ConvexError("No verification found for this email");
    }

    if (verification.verified) {
      throw new ConvexError("Email is already verified");
    }

    if (verification.expiresAt < Date.now()) {
      throw new ConvexError(
        "Verification code has expired. Please request a new one."
      );
    }

    if (verification.code !== code) {
      throw new ConvexError("Invalid verification code");
    }

    await ctx.runMutation(internal.authMutations.markEmailVerified, {
      email: normalizedEmail,
    });

    return { message: "Email verified successfully" };
  },
});

export const resendVerification = action({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const normalizedEmail = email.toLowerCase();

    const user = await ctx.runQuery(internal.authQueries.getUserByEmail, {
      email: normalizedEmail,
    });
    if (!user) {
      return {
        message:
          "If an account exists, a new verification code has been sent.",
      };
    }

    if (user.emailVerified) {
      throw new ConvexError("Email is already verified");
    }

    const verificationCode = generateVerificationCode();
    await ctx.runMutation(internal.authMutations.createVerification, {
      email: normalizedEmail,
      code: verificationCode,
      expiresAt: Date.now() + VERIFICATION_EXPIRY_MS,
    });

    await ctx.runAction(internal.email.sendVerificationEmail, {
      toEmail: normalizedEmail,
      verificationCode,
      fullName: user.fullName,
    });

    return { message: "Verification code sent." };
  },
});

export const requestPasswordReset = action({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const normalizedEmail = email.toLowerCase();
    const genericMessage =
      "If an account exists with that email, you will receive password reset instructions.";

    const user = await ctx.runQuery(internal.authQueries.getUserByEmail, {
      email: normalizedEmail,
    });
    if (!user) {
      return { message: genericMessage };
    }

    const resetToken = generateResetToken();
    await ctx.runMutation(internal.authMutations.createResetToken, {
      userId: user._id,
      token: resetToken,
      expiresAt: Date.now() + RESET_TOKEN_EXPIRY_MS,
    });

    try {
      await ctx.runAction(internal.email.sendPasswordResetEmail, {
        toEmail: normalizedEmail,
        resetToken,
        fullName: user.fullName,
      });
    } catch (e) {
      console.error("Failed to send password reset email:", e);
    }

    return { message: genericMessage };
  },
});

export const resetPassword = action({
  args: {
    token: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, { token, newPassword }) => {
    if (newPassword.length < 8) {
      throw new ConvexError("Password must be at least 8 characters long");
    }

    const resetToken = await ctx.runQuery(
      internal.authQueries.getResetToken,
      { token }
    );

    if (!resetToken) {
      throw new ConvexError("Invalid or expired reset token");
    }

    if (resetToken.expiresAt < Date.now()) {
      await ctx.runMutation(internal.authMutations.deleteResetToken, {
        token,
      });
      throw new ConvexError(
        "Reset token has expired. Please request a new one."
      );
    }

    const hashedPassword = await hashPassword(newPassword);
    await ctx.runMutation(internal.authMutations.updateUserPassword, {
      userId: resetToken.userId,
      password: hashedPassword,
    });

    await ctx.runMutation(internal.authMutations.deleteResetToken, { token });

    return {
      message:
        "Password reset successfully. You can now log in with your new password.",
    };
  },
});

export const changePassword = action({
  args: {
    token: v.string(),
    currentPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, { token, currentPassword, newPassword }) => {
    if (newPassword.length < 8) {
      throw new ConvexError(
        "New password must be at least 8 characters long"
      );
    }

    const session = await ctx.runQuery(internal.authQueries.getSession, {
      token,
    });
    if (!session) {
      throw new ConvexError("Not authenticated");
    }

    const user = await ctx.runQuery(internal.authQueries.getUserById, {
      userId: session.userId,
    });
    if (!user) {
      throw new ConvexError("User not found");
    }

    const isValid = await comparePasswords(currentPassword, user.password);
    if (!isValid) {
      throw new ConvexError("Current password is incorrect");
    }

    const hashedPassword = await hashPassword(newPassword);
    await ctx.runMutation(internal.authMutations.updateUserPassword, {
      userId: user._id,
      password: hashedPassword,
    });

    return { message: "Password changed successfully" };
  },
});
