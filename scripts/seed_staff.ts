/**
 * scripts/seed_staff.ts — W1.4 staff account provisioning.
 *
 * Creates Firebase Auth accounts with custom claims { role: "nurse" | "admin" }.
 * Run with: npx tsx scripts/seed_staff.ts
 *
 * Requires in .env.local:
 *   FIREBASE_SERVICE_ACCOUNT_PATH=path/to/serviceAccount.json
 *   STAFF_ACCOUNTS=nurse001:NursePass!1,admin001:AdminPass!1
 *   # format: staffId:password,staffId:password
 *   # email derived as: {staffId}@triageiq.internal
 *
 * NEVER commit service account keys or passwords.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

// Load .env.local
const envPath = path.resolve(process.cwd(), '.env.local');
if (!fs.existsSync(envPath)) {
  console.error('ERROR: .env.local not found. Copy .env.local.example and fill it in.');
  process.exit(1);
}
const env = Object.fromEntries(
  fs.readFileSync(envPath, 'utf8')
    .split('\n')
    .filter(l => l.trim() && !l.startsWith('#'))
    .map(l => l.split('=').map(s => s.trim()) as [string, string])
);

const saPath   = env['FIREBASE_SERVICE_ACCOUNT_PATH'];
const accounts = env['STAFF_ACCOUNTS'];

if (!saPath || !accounts) {
  console.error('ERROR: FIREBASE_SERVICE_ACCOUNT_PATH and STAFF_ACCOUNTS must be set in .env.local');
  process.exit(1);
}

// Dynamic import firebase-admin (must be installed: npm i -D firebase-admin)
async function run() {
  let admin: typeof import('firebase-admin');
  try {
    // @ts-ignore
    admin = await import('firebase-admin');
  } catch {
    console.error('ERROR: firebase-admin not installed. Run: npm install -D firebase-admin');
    process.exit(1);
  }

  const serviceAccount = JSON.parse(fs.readFileSync(path.resolve(saPath), 'utf8'));
  if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }

  const pairs = accounts.split(',').map(p => p.trim()).filter(Boolean);
  for (const pair of pairs) {
    const [staffId, password] = pair.split(':');
    if (!staffId || !password) { console.warn(`SKIP: bad format "${pair}"`); continue; }

    const email = `${staffId.toLowerCase()}@triageiq.internal`;
    // Role: staffId starting with "admin" gets Admin, else Nurse
    const roleClaim = staffId.toLowerCase().startsWith('admin') ? 'admin' : 'nurse';

    try {
      let uid: string;
      try {
        const existing = await admin.auth().getUserByEmail(email);
        await admin.auth().updateUser(existing.uid, { password, displayName: staffId });
        uid = existing.uid;
        console.log(`UPDATED: ${email}`);
      } catch (e: unknown) {
        if ((e as { code?: string }).code === 'auth/user-not-found') {
          const created = await admin.auth().createUser({ email, password, displayName: staffId });
          uid = created.uid;
          console.log(`CREATED: ${email}`);
        } else { throw e; }
      }
      await admin.auth().setCustomUserClaims(uid, { role: roleClaim });
      console.log(`  → custom claim set: role=${roleClaim}`);
    } catch (err) {
      console.error(`FAILED ${email}:`, err);
    }
  }
  console.log('Done.');
  process.exit(0);
}

run();
