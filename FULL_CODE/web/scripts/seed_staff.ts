import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const staff = [
  { id: process.env.NURSE_ID, password: process.env.NURSE_PASSWORD, role: 'nurse' },
  { id: process.env.ADMIN_ID, password: process.env.ADMIN_PASSWORD, role: 'admin' },
].map(person => ({ ...person, id: person.id?.trim(), password: person.password }));

const missingConfig = [
  ['VITE_SUPABASE_URL', url], ['SUPABASE_SERVICE_ROLE_KEY', serviceKey],
  ['NURSE_ID', staff[0].id], ['NURSE_PASSWORD', staff[0].password],
  ['ADMIN_ID', staff[1].id], ['ADMIN_PASSWORD', staff[1].password],
].filter(([, value]) => !value).map(([name]) => name as string);
const shortPasswords = staff.filter(person => person.password && person.password.length < 10).map(person => `${person.role} password`);
if (missingConfig.length || shortPasswords.length) {
  const missingMessage = missingConfig.length ? `Missing or empty settings: ${missingConfig.join(', ')}.` : '';
  const shortMessage = shortPasswords.length ? ` Too short (minimum 10 characters): ${shortPasswords.join(', ')}.` : '';
  console.error(`Staff seeding configuration incomplete. ${missingMessage}${shortMessage} Values were not displayed.`);
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  const { data: listed, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) {
    const status = typeof listError.status === 'number' ? `HTTP ${listError.status}` : 'no HTTP status';
    const code = typeof listError.code === 'string' ? `, code ${listError.code}` : '';
    throw new Error(`Could not inspect existing staff accounts (${status}${code}). Verify the project URL and service-role key belong to the same Supabase project.`);
  }

  for (const person of staff) {
    const email = `${person.id!.toLowerCase()}@staff.triageiq.test`;
    const emailMatch = listed.users.find(user => user.email?.toLowerCase() === email);
    const roleMatches = listed.users.filter(user => user.app_metadata?.role === person.role);
    if (roleMatches.length > 1) {
      throw new Error(`Multiple ${person.role} accounts exist. Resolve duplicate role accounts before reseeding.`);
    }
    if (emailMatch && emailMatch.app_metadata?.role !== person.role) {
      throw new Error(`The configured ${person.role} ID is already assigned to a different account.`);
    }
    // Match the existing role account first so changing its staff ID updates the
    // account email instead of creating a second user with the same role.
    const existing = roleMatches[0] ?? emailMatch;
    const attributes = {
      email,
      password: person.password!,
      email_confirm: true,
      user_metadata: { staff_id: person.id },
      app_metadata: { role: person.role, staff_id: person.id },
    };
    const result = existing
      ? await supabase.auth.admin.updateUserById(existing.id, attributes)
      : await supabase.auth.admin.createUser(attributes);
    if (result.error) throw new Error(`Could not provision the ${person.role} account.`);
  }
  console.log('PASS: Nurse and Admin accounts are confirmed and carry app_metadata role claims.');
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Staff provisioning failed.');
  process.exitCode = 1;
});
