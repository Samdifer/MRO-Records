// Based on javascript_auth_all_persistance blueprint
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User } from "@shared/schema";
import { sendVerificationEmail, generateVerificationCode, sendPasswordResetEmail, generateResetToken } from "./emailService";

declare module "express-session" {
  interface SessionData {
    impersonatedUserId?: string;
  }
}

declare global {
  namespace Express {
    interface User extends Omit<import("@shared/schema").User, "password"> {}
  }
}

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export async function comparePasswords(supplied: string, stored: string) {
  try {
    const [hashed, salt] = stored.split(".");
    
    // Validate that we have both hash and salt
    if (!hashed || !salt) {
      return false;
    }
    
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    // If password comparison fails for any reason (invalid format, etc.), 
    // treat it as authentication failure
    return false;
  }
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    },
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(
      { usernameField: 'email' },
      async (email, password, done) => {
        try {
          const user = await storage.getUserByEmail(email);
          if (!user || !(await comparePasswords(password, user.password))) {
            return done(null, false);
          }
          // Don't include password in session
          const { password: _, ...userWithoutPassword } = user;
          return done(null, userWithoutPassword);
        } catch (err) {
          return done(err);
        }
      }
    ),
  );

  passport.serializeUser((user, done) => done(null, user.id));

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      if (!user) {
        return done(null, false);
      }
      const { password: _, ...userWithoutPassword } = user;
      done(null, userWithoutPassword);
    } catch (err) {
      done(err);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      const existingEmail = await storage.getUserByEmail(req.body.email);
      if (existingEmail) {
        return res.status(400).send("Email already exists");
      }

      // Validate email domain
      const email = req.body.email.toLowerCase();
      const allowedDomains = ['@elevate-mro.com', '@elevatejet.com', '@eag.aero'];
      const isAllowedDomain = allowedDomains.some(domain => email.endsWith(domain));
      
      if (!isAllowedDomain) {
        return res.status(400).send("Registration is limited to Elevate MRO, Elevate Jet, and EAG Aero email addresses.");
      }

      // Create unverified user
      const user = await storage.createUser({
        ...req.body,
        password: await hashPassword(req.body.password),
        emailVerified: false,
      });

      // Generate and store verification code
      const verificationCode = generateVerificationCode();
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 15); // 15 minutes expiry

      await storage.createEmailVerification({
        email: user.email,
        code: verificationCode,
        expiresAt,
        verified: false,
      });

      // Send verification email
      try {
        await sendVerificationEmail(user.email, verificationCode, user.fullName);
      } catch (emailError) {
        console.error("Failed to send verification email:", emailError);
        // Don't fail registration if email fails - user can request resend
      }

      // Return user info without logging in
      const { password: _, ...userWithoutPassword } = user;
      res.status(201).json({
        ...userWithoutPassword,
        message: "Registration successful. Please check your email for the verification code."
      });
    } catch (error) {
      next(error);
    }
  });

  // Test user registration endpoint (development only)
  app.post("/api/register-test-user", async (req, res, next) => {
    try {
      // Block in production
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({
          error: "Test user registration is not available in production",
          message: "This endpoint is only available in development mode for testing purposes."
        });
      }

      const existingEmail = await storage.getUserByEmail(req.body.email);
      if (existingEmail) {
        return res.status(400).send("Email already exists");
      }

      // Create pre-verified test user
      const user = await storage.createUser({
        fullName: req.body.fullName,
        email: req.body.email,
        password: await hashPassword(req.body.password),
        role: req.body.role || "user", // Support optional role parameter
        emailVerified: true,
        verifiedAt: new Date(),
      } as any);

      // Return user info without logging in
      const { password: _, ...userWithoutPassword } = user;
      res.status(201).json({
        ...userWithoutPassword,
        message: "Test user created successfully (pre-verified, development only)"
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/login", (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) {
        return next(err);
      }
      if (!user) {
        return res.status(401).send("Incorrect username or password");
      }
      
      req.logIn(user, async (err) => {
        if (err) {
          return next(err);
        }
        
        // Check if email is verified
        if (!user.emailVerified) {
          return res.status(403).json({
            error: "Email not verified",
            message: "Please verify your email address before logging in. Check your inbox for the verification code."
          });
        }
        
        res.status(200).json(user);
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  // Password reset request endpoint
  app.post("/api/request-reset", async (req, res, next) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).send("Email is required");
      }
      
      // Find user by email
      const user = await storage.getUserByEmail(email);
      
      // Always return success even if user doesn't exist (security best practice)
      // to prevent email enumeration attacks
      if (!user) {
        return res.status(200).json({ 
          message: "If an account exists with that email, you will receive password reset instructions." 
        });
      }
      
      // Generate reset token
      const resetToken = generateResetToken();
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour expiry
      
      // Save token to database
      await storage.createPasswordResetToken(user.id, resetToken, expiresAt);
      
      // Send password reset email
      try {
        await sendPasswordResetEmail(user.email, resetToken, user.fullName);
      } catch (emailError) {
        console.error("Failed to send password reset email:", emailError);
        // Don't expose email error to user for security reasons
      }
      
      res.status(200).json({ 
        message: "If an account exists with that email, you will receive password reset instructions." 
      });
    } catch (error) {
      next(error);
    }
  });

  // Password reset endpoint
  app.post("/api/reset-password", async (req, res, next) => {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).send("Token and new password are required");
      }
      
      if (newPassword.length < 8) {
        return res.status(400).send("Password must be at least 8 characters long");
      }
      
      // Get token from database
      const resetToken = await storage.getPasswordResetToken(token);
      
      if (!resetToken) {
        return res.status(400).send("Invalid or expired reset token");
      }
      
      // Check if token has expired
      if (new Date() > resetToken.expiresAt) {
        // Delete expired token
        await storage.deletePasswordResetToken(token);
        return res.status(400).send("Reset token has expired. Please request a new one.");
      }
      
      // Update user password
      const hashedPassword = await hashPassword(newPassword);
      await storage.updateUser(resetToken.userId, { password: hashedPassword });
      
      // Delete used token
      await storage.deletePasswordResetToken(token);
      
      // Clean up expired tokens
      await storage.deleteExpiredResetTokens();
      
      res.status(200).json({ message: "Password reset successfully. You can now log in with your new password." });
    } catch (error) {
      next(error);
    }
  });

  // User password change endpoint
  app.post("/api/change-password", isAuthenticated, async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      
      if (!currentPassword || !newPassword) {
        return res.status(400).send("Current password and new password are required");
      }
      
      if (newPassword.length < 8) {
        return res.status(400).send("New password must be at least 8 characters long");
      }
      
      // Get the full user record with password
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).send("User not found");
      }
      
      // Verify current password
      const isValidPassword = await comparePasswords(currentPassword, user.password);
      if (!isValidPassword) {
        return res.status(401).send("Current password is incorrect");
      }
      
      // Hash new password and update
      const hashedNewPassword = await hashPassword(newPassword);
      await storage.updateUser(userId, { password: hashedNewPassword });
      
      res.status(200).json({ message: "Password changed successfully" });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/user", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    // If admin is impersonating another user, return the impersonated user
    if (req.session.impersonatedUserId && req.user!.role === "admin") {
      try {
        const impersonatedUser = await storage.getUser(req.session.impersonatedUserId);
        if (impersonatedUser) {
          const { password: _, ...userWithoutPassword } = impersonatedUser;
          return res.json({
            ...userWithoutPassword,
            isImpersonating: true,
            realAdminId: req.user!.id,
          });
        }
      } catch (err) {
        console.error("Error fetching impersonated user:", err);
      }
    }
    
    res.json(req.user);
  });

  // Admin impersonation endpoints
  app.post("/api/admin/impersonate/:userId", isAdmin, async (req, res, next) => {
    try {
      const targetUser = await storage.getUser(req.params.userId);
      if (!targetUser) {
        return res.status(404).send("User not found");
      }
      
      // Store the impersonated user ID in session
      req.session.impersonatedUserId = req.params.userId;
      
      // Save session and return the impersonated user
      req.session.save((err) => {
        if (err) return next(err);
        const { password: _, ...userWithoutPassword } = targetUser;
        res.json({
          ...userWithoutPassword,
          isImpersonating: true,
          realAdminId: req.user!.id,
        });
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/stop-impersonation", isAdmin, async (req, res, next) => {
    try {
      delete req.session.impersonatedUserId;
      
      req.session.save((err) => {
        if (err) return next(err);
        res.json(req.user);
      });
    } catch (error) {
      next(error);
    }
  });

  // Admin password reset endpoint
  app.post("/api/admin/reset-password/:userId", isAdmin, async (req, res, next) => {
    try {
      const { newPassword } = req.body;
      const { userId } = req.params;
      
      if (!newPassword) {
        return res.status(400).send("New password is required");
      }
      
      if (newPassword.length < 8) {
        return res.status(400).send("New password must be at least 8 characters long");
      }
      
      // Check if user exists
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).send("User not found");
      }
      
      // Hash new password and update (admin override - no current password check)
      const hashedNewPassword = await hashPassword(newPassword);
      await storage.updateUser(userId, { password: hashedNewPassword });
      
      res.status(200).json({ message: "Password reset successfully" });
    } catch (error) {
      next(error);
    }
  });
}

// Middleware to check if user is authenticated
export function isAuthenticated(req: any, res: any, next: any) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.sendStatus(401);
}

// Middleware to check if user is admin (checks real user, not impersonated)
export function isAdmin(req: any, res: any, next: any) {
  if (req.isAuthenticated() && req.user.role === "admin") {
    return next();
  }
  res.sendStatus(403);
}

// Middleware to set effective user (impersonated user if admin is impersonating)
export async function setEffectiveUser(req: any, res: any, next: any) {
  if (!req.isAuthenticated()) {
    return next();
  }
  
  // If admin is impersonating, use the impersonated user
  if (req.session.impersonatedUserId && req.user.role === "admin") {
    const impersonatedUser = await storage.getUser(req.session.impersonatedUserId);
    if (impersonatedUser) {
      req.effectiveUser = impersonatedUser;
      req.isImpersonating = true;
    } else {
      req.effectiveUser = req.user;
      req.isImpersonating = false;
    }
  } else {
    req.effectiveUser = req.user;
    req.isImpersonating = false;
  }
  
  next();
}
