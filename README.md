# TverTask

TverTask is a Next.js task dashboard. Task activity is stored locally when Supabase is not configured and is synchronized through Supabase when the environment variables are present.

## Connect Supabase

This setup uses one shared `app_state` row for the workspace. It is intended for a personal app or a trusted private deployment. Because the app currently has no sign-in screen, anyone who can access the deployed app and its Supabase URL can access that workspace. Do not store sensitive information in tasks until authentication is added.

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. In the Supabase dashboard, open **SQL Editor**, create a new query, paste the contents of [`supabase-schema.sql`](./supabase-schema.sql), and click **Run**.
3. Open **Project Settings → API**. Copy the **Project URL** and the publishable/anon key.
4. In the project root, copy `.env.example` to `.env.local`.
5. Put the values into `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   NEXT_PUBLIC_SUPABASE_WORKSPACE_ID=default
   ```

   Use the same `NEXT_PUBLIC_SUPABASE_WORKSPACE_ID` on every device and deployment that should share data.
6. Stop and restart the development server after changing `.env.local`:

   ```bash
   npm run dev
   ```

7. Open TverTask, add a test task, and confirm the header changes to **Synced**.
8. Open the app on another device using the same deployed URL. Use the same environment variables/workspace ID; the task should appear there. If both apps are open, changes are also delivered in realtime.

Existing tasks in that browser are automatically copied to Supabase only when the workspace row is empty. If the row already contains data, that cloud data is used.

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
