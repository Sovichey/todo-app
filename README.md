# TverTask

TverTask is a Next.js task dashboard. Task activity is stored locally when Supabase is not configured and is synchronized through Supabase for the signed-in user when the environment variables are present.

## Connect Supabase

Each signed-in user gets a separate `app_state` row. Supabase Row Level Security prevents users from reading or changing another user's tasks.

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. In the Supabase dashboard, open **SQL Editor**, create a new query, paste the contents of [`supabase-schema.sql`](./supabase-schema.sql), and click **Run**.
3. In **Authentication → Providers → Email**, enable the Email provider. You can require email confirmation or disable it for personal testing.
4. Open **Project Settings → API**. Copy the **Project URL** and the publishable/anon key.
5. In the project root, copy `.env.example` to `.env.local`.
6. Put the values into `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   NEXT_PUBLIC_SUPABASE_WORKSPACE_ID=default
   ```

   Use the same `NEXT_PUBLIC_SUPABASE_WORKSPACE_ID` on every device and deployment that should share data.
7. Stop and restart the development server after changing `.env.local`:

   ```bash
   npm run dev
   ```

8. Open TverTask and create an account or sign in. Add a test task and confirm the header changes to **Synced**.
9. Open the app on another device using the same deployed URL and sign in with the same account. The task should appear there. If both apps are open, changes are also delivered in realtime.

Existing tasks in the browser are copied into the signed-in user's Supabase row only when that row is empty. If the row already contains data, that cloud data is used.

## Automatic task backups

The Supabase schema creates an append-only task history. Before a task-data change or deletion, the previous cloud snapshot is stored in `app_state_history` and retained indefinitely. Signed-in users can open **Profile → Task backup history** to browse snapshots and restore one; restoring also backs up the current snapshot first.

For an existing Supabase project, run the updated `supabase-schema.sql` in the SQL Editor to enable backup capture and the restore history. Backups are stored in the same Supabase project as the live data, so also enable Supabase's project-level backups for protection against project or database loss.

## Local development

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
