# Supabase setup for the OPD prototype

Use the existing project, or create one in the Supabase dashboard. Do not share or paste the service-role key.

1. Open **Project Settings → API** and copy the **Project URL** and **anon / publishable key**.
2. Open **SQL Editor**, paste the full contents of [`FULL_CODE/supabase/schema.sql`](../../supabase/schema.sql), and run it.
3. Open **Authentication → Providers → Email** and turn off **Allow new users to sign up**.
4. In **Authentication → Users**, create the two confirmed accounts with emails `nurse123@staff.triageiq.test` and `admin@staff.triageiq.test`. Choose passwords of at least 10 characters. Do not create more staff accounts.
5. Set the role claim on each user from the SQL Editor, using that user’s actual auth UUID:

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"nurse","staff_id":"nurse123"}'::jsonb
   where email = 'nurse123@staff.triageiq.test';

   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin","staff_id":"admin"}'::jsonb
   where email = 'admin@staff.triageiq.test';
   ```

6. Confirm the SQL updates affected exactly one row each. The app reads `role` from `app_metadata`; user-editable metadata is ignored.
7. Send the Project URL and anon / publishable key to Codex so the local app can be configured. The anon key is designed for browser use. Never send the service-role key.

For local synthetic-data seeding only, the project owner may place the service-role key in ignored `.env.local`. It is not needed for browser auth or the web client and must never be committed or exposed through a `VITE_` variable.

The database schema gives anonymous users no table read access to visits, beds, ambulances, or pre-arrival cases. Public pre-arrival creation is through a constrained RPC, and public case status returns only stage and provisional level.
