import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const staff = [
  { id: process.env.NURSE_ID, password: process.env.NURSE_PASSWORD, role: 'nurse' },
  { id: process.env.ADMIN_ID, password: process.env.ADMIN_PASSWORD, role: 'admin' },
].map(person => ({ ...person, id: person.id?.trim(), password: person.password }));

if (!url || !serviceKey || staff.some(person => !person.id || !person.password || person.password.length < 10)) {
  console.error('Staff seeding requires Supabase URL, service key, both staff IDs and passwords of at least 10 characters.');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  const { data: listed, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) throw new Error('Could not inspect existing staff accounts.');

  for (const person of staff) {
    const email = `${person.id!.toLowerCase()}@staff.triageiq.test`;
    const existing = listed.users.find(user => user.email?.toLowerCase() === email);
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
