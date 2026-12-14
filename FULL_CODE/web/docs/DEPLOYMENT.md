# GitHub and Vercel deployment

These steps apply after the web app has been moved to `FULL_CODE/web/` and the root has been reduced to the submission package. Python H1 training and evaluation remain local-only.

## Create a private GitHub repository

1. Sign in to GitHub and choose **New repository**.
2. Enter a repository name, select **Private**, and leave “Add a README” unchecked.
3. Create the repository and copy its HTTPS remote URL.
4. From the project checkout, run `git remote add origin <private-repository-url>` if no origin exists, then push the active branch with `git push -u origin <branch-name>`.
5. On GitHub, open **Settings → General** and confirm the repository is private. Do not upload `.env.local`, `data/`, Python model files, or the extracted source archive.

## Import into Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Import the private GitHub repository and grant access only to that repository.
3. In project configuration, set **Root Directory** to `FULL_CODE/web` and enable the option to include files outside the root directory if Vercel offers it. The web app is self-contained after the layout move.
4. Use the detected Vite framework preset. Build command: `npm run build`; output directory: `dist`.
5. Add these variables to **Settings → Environment Variables** for Preview and Production:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_HOSPITAL_LAT`
   - `VITE_HOSPITAL_LNG`
   - `GEMINI_API_KEY` (server-side function only; never prefix it with `VITE_`)
6. Keep `VITE_DEMO_MODE` unset in production. The anon key is public by design; never add a Supabase service-role key to Vercel browser variables.
7. Deploy. For later changes, push the branch and use **Deployments → Redeploy** if Vercel does not start a new build automatically.

## After deployment

Open `/staff/login`, sign in with an owner-provisioned account, and check `/staff/triage`, `/staff/queues`, and `/staff/bed-board` after a hard refresh. Test two authenticated windows for realtime updates. The Gemini endpoint must return an empty tag list when called without a valid Nurse/Admin session. These are deployment verification steps; they have not been performed from this local workspace.
