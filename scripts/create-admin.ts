#!/usr/bin/env tsx

/**
 * Create Admin User Script
 * 
 * This script allows you to create an administrator account in the production database.
 * It uses the same scrypt password hashing that the application uses for security consistency.
 * 
 * Usage with command-line arguments:
 *   DATABASE_URL=<db_url> tsx scripts/create-admin.ts "Full Name" "email@example.com" "password"
 * 
 * Usage with interactive prompts:
 *   DATABASE_URL=<db_url> tsx scripts/create-admin.ts
 * 
 * Example (Production):
 *   NODE_ENV=production DATABASE_URL=postgresql://... tsx scripts/create-admin.ts "Sam Sandifer" "sam.sandifer@elevate-mro.com" "your_secure_password"
 * 
 * Example (Development):
 *   tsx scripts/create-admin.ts "Test Admin" "testadmin@elevate-mro.com" "testpassword123"
 */

import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { users } from '../shared/schema';
import { eq } from 'drizzle-orm';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';
import * as readline from 'readline';
import ws from 'ws';

// Configure WebSocket for Neon
neonConfig.webSocketConstructor = ws;

const scryptAsync = promisify(scrypt);

// Hash password using scrypt (same method as server/auth.ts)
async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

// Prompt user for input (only used in interactive mode)
function prompt(question: string, hidden: boolean = false): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true
  });

  return new Promise((resolve) => {
    if (hidden) {
      const stdin = process.stdin as any;
      stdin.setRawMode(true);
      
      let password = '';
      
      const onData = (char: Buffer) => {
        const charStr = char.toString();
        
        if (charStr === '\n' || charStr === '\r' || charStr === '\u0004') {
          stdin.setRawMode(false);
          stdin.removeListener('data', onData);
          rl.close();
          console.log('');
          resolve(password);
        } else if (charStr === '\u0003') { // Ctrl+C
          stdin.setRawMode(false);
          process.exit(0);
        } else if (charStr === '\u007f' || charStr === '\b') { // Backspace
          if (password.length > 0) {
            password = password.slice(0, -1);
            process.stdout.write('\b \b');
          }
        } else if (charStr >= ' ') { // Printable character
          password += charStr;
          process.stdout.write('*');
        }
      };
      
      rl.question(question, () => {});
      stdin.on('data', onData);
    } else {
      rl.question(question, (answer) => {
        rl.close();
        resolve(answer);
      });
    }
  });
}

async function main() {
  console.log('\n=== Create Administrator Account ===\n');

  // Check for required environment variables
  if (!process.env.DATABASE_URL) {
    console.error('❌ ERROR: DATABASE_URL environment variable is not set.');
    console.error('\nUsage:');
    console.error('  DATABASE_URL=<your_database_url> tsx scripts/create-admin.ts [fullName] [email] [password]\n');
    process.exit(1);
  }

  // Parse command-line arguments
  const args = process.argv.slice(2);
  let fullName: string;
  let email: string;
  let password: string;

  if (args.length === 3) {
    // Command-line mode
    [fullName, email, password] = args;
    console.log('Using command-line arguments...\n');
  } else if (args.length === 0) {
    // Interactive mode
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

    // Get user details interactively
    fullName = await prompt('Full Name: ');
    email = await prompt('Email Address: ');
    password = await prompt('Password (min 8 characters): ', true);
  } else {
    console.error('❌ ERROR: Invalid arguments.');
    console.error('\nUsage:');
    console.error('  Interactive: tsx scripts/create-admin.ts');
    console.error('  With args:   tsx scripts/create-admin.ts "Full Name" "email@example.com" "password"\n');
    process.exit(1);
  }

  try {
    // Validate inputs
    if (!fullName || fullName.trim().length === 0) {
      console.error('\n❌ ERROR: Full name is required.');
      process.exit(1);
    }

    if (!email || !email.includes('@')) {
      console.error('\n❌ ERROR: Valid email address is required.');
      process.exit(1);
    }

    if (!password || password.length < 8) {
      console.error('\n❌ ERROR: Password must be at least 8 characters long.');
      process.exit(1);
    }

    // Connect to database
    console.log('Connecting to database...');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const db = drizzle({ client: pool });

    // Check if user already exists
    console.log('Checking for existing user...');
    const existingUsers = await db.select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()));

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
    const [newUser] = await db.insert(users).values({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: 'admin',
      emailVerified: true,
      verifiedAt: new Date(),
    } as any).returning();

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

  } catch (error: any) {
    console.error('\n❌ ERROR:', error.message);
    console.error('\nFull error details:');
    console.error(error);
    process.exit(1);
  }
}

main();
