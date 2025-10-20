#!/usr/bin/env node

/**
 * Create Admin User Script
 * 
 * This script allows you to create an administrator account in the production database.
 * It uses the same scrypt password hashing that the application uses for security consistency.
 * 
 * Usage:
 *   NODE_ENV=production DATABASE_URL=<your_production_db_url> node scripts/create-admin.js
 * 
 * Example:
 *   NODE_ENV=production DATABASE_URL=postgresql://... node scripts/create-admin.js
 * 
 * You will be prompted for:
 *   - Full Name
 *   - Email Address
 *   - Password (hidden input)
 */

import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from '../shared/schema.js';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';
import * as readline from 'readline';

const scryptAsync = promisify(scrypt);

// Hash password using scrypt (same method as server/auth.ts)
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const buf = await scryptAsync(password, salt, 64);
  return `${buf.toString("hex")}.${salt}`;
}

// Prompt user for input
function prompt(question, hidden = false) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    if (hidden) {
      // Hide password input
      const stdin = process.stdin;
      stdin.on('data', (char) => {
        char = char.toString();
        switch (char) {
          case '\n':
          case '\r':
          case '\u0004':
            stdin.pause();
            break;
          default:
            process.stdout.write('\b \b');
            break;
        }
      });
    }

    rl.question(question, (answer) => {
      rl.close();
      if (hidden) {
        console.log(''); // New line after hidden input
      }
      resolve(answer);
    });
  });
}

async function main() {
  console.log('\n=== Create Administrator Account ===\n');

  // Check for required environment variables
  if (!process.env.DATABASE_URL) {
    console.error('❌ ERROR: DATABASE_URL environment variable is not set.');
    console.error('\nUsage:');
    console.error('  DATABASE_URL=<your_database_url> node scripts/create-admin.js\n');
    process.exit(1);
  }

  // Warn if not in production mode
  if (process.env.NODE_ENV !== 'production') {
    console.warn('⚠️  WARNING: NODE_ENV is not set to "production"');
    console.warn('   You are creating an admin user in the DEVELOPMENT database.\n');
    
    const confirm = await prompt('Continue anyway? (yes/no): ');
    if (confirm.toLowerCase() !== 'yes') {
      console.log('Aborted.');
      process.exit(0);
    }
    console.log('');
  }

  try {
    // Connect to database
    console.log('Connecting to database...');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const db = drizzle({ client: pool, schema });

    // Get user details
    const fullName = await prompt('Full Name: ');
    const email = await prompt('Email Address: ');
    const password = await prompt('Password (min 8 characters): ', true);

    // Validate inputs
    if (!fullName || fullName.trim().length === 0) {
      console.error('\n❌ ERROR: Full name is required.');
      await pool.end();
      process.exit(1);
    }

    if (!email || !email.includes('@')) {
      console.error('\n❌ ERROR: Valid email address is required.');
      await pool.end();
      process.exit(1);
    }

    if (!password || password.length < 8) {
      console.error('\n❌ ERROR: Password must be at least 8 characters long.');
      await pool.end();
      process.exit(1);
    }

    // Check if user already exists
    console.log('\nChecking for existing user...');
    const existingUsers = await db.select()
      .from(schema.users)
      .where(schema.eq(schema.users.email, email.toLowerCase()));

    if (existingUsers.length > 0) {
      console.error(`\n❌ ERROR: A user with email "${email}" already exists.`);
      console.error('   User ID:', existingUsers[0].id);
      console.error('   Role:', existingUsers[0].role);
      console.error('   Created:', existingUsers[0].createdAt);
      
      console.log('\nIf you need to update this user to admin, use the admin panel or database tools.');
      await pool.end();
      process.exit(1);
    }

    // Hash password
    console.log('Hashing password...');
    const hashedPassword = await hashPassword(password);

    // Create admin user
    console.log('Creating admin user...');
    const [newUser] = await db.insert(schema.users).values({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: 'admin',
      emailVerified: true,
      verifiedAt: new Date(),
    }).returning();

    console.log('\n✅ SUCCESS: Administrator account created!\n');
    console.log('Details:');
    console.log('  User ID:', newUser.id);
    console.log('  Full Name:', newUser.fullName);
    console.log('  Email:', newUser.email);
    console.log('  Role:', newUser.role);
    console.log('  Email Verified:', newUser.emailVerified);
    console.log('  Created:', newUser.createdAt);
    console.log('\nYou can now log in to the application with these credentials.\n');

    // Clean up
    await pool.end();
    process.exit(0);

  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
    console.error('\nFull error details:');
    console.error(error);
    process.exit(1);
  }
}

main();
