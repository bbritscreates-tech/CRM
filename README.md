# Brits Web Solutions CRM — Stage 1 starter

A responsive Next.js dashboard shell for the Brits Web Solutions cloud CRM.

## What is included
- Premium dark-navy sidebar and clean dashboard
- Responsive PC/tablet/mobile layout
- Workspace navigation preview
- Dashboard metric placeholders (no invented business figures)
- Dismissible setup notice
- Interactive sample task checkboxes
- Sample activity clearly labelled as illustrative

This is a **Stage 1 front-end starter**, not yet a production CRM. Authentication, persistent database records, real reports, invoice generation, backups and integrations are not connected yet.

## Requirements
- Node.js 20.9 or newer
- npm
- A code editor such as Visual Studio Code

## Run on your PC
1. Extract this ZIP.
2. Open the extracted `brits-web-solutions-crm` folder in Visual Studio Code.
3. Open Terminal → New Terminal.
4. Run:

   ```bash
   npm install
   npm run dev
   ```

5. Open http://localhost:3000 in your browser.

To stop the development server, press `Ctrl + C` in the terminal.

## Temporary online preview
After testing locally:
1. Create a private GitHub repository and upload this project (do not upload `.env` files or secrets).
2. Create a Vercel account and import that repository.
3. Accept the default Next.js build settings and deploy.
4. Vercel will provide a temporary `*.vercel.app` address.

The deployed dashboard is only a visual prototype until authentication and database access are implemented. Do not enter real customer, financial or confidential data yet.

## Supabase setup — prepare for Stage 1 authentication
1. Create a Supabase project in the region closest to your users, if available.
2. Keep the project private; use a strong unique database password.
3. In Supabase Project Settings → API, locate the Project URL and publishable/anon key.
4. Copy `.env.example` to `.env.local` and add the values:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-OR-ANON-KEY
   ```

5. Do not put a service-role key in any `NEXT_PUBLIC_` variable or browser code.
6. Do not treat the app as secure until server-side authentication and Row Level Security policies have been implemented and tested.

## Next implementation stage
- Add Supabase SSR authentication (login, logout, protected routes)
- Create the company profile and user profile tables
- Enable Row Level Security on every business-data table
- Add client and lead CRUD screens
- Replace all sample dashboard content with database-backed data

## Important
- All displayed names and activity are fictional examples.
- Metric values intentionally show placeholders rather than fabricated totals.
- This starter uses South African English locale conventions (`en-ZA`) and is intended for SAST operations.
