# Putting MyLife OS online, free

You need three free accounts: GitHub (you have this), [Supabase](https://supabase.com) and [Cloudflare](https://cloudflare.com). None should ask for a card for what is used here; if one does, stop and check.

**Until backups exist (Milestone 2), use this for trying the app, not for records you can't lose.**

## 1. Make the repository private
GitHub → repository → Settings → General → Danger Zone → Change visibility.

## 2. Create the database
1. In Supabase, create a project. Region: **South Asia (Mumbai)**. Plan: **Free**.
2. Save the database password in your password manager.
3. On a computer with Node 22, in this project's folder:
   ```bash
   corepack enable && pnpm install
   pnpm exec supabase login
   pnpm exec supabase link      # choose the project
   pnpm exec supabase db push   # creates the tables
   ```
4. In the Supabase dashboard, under **Authentication**:
   - Email sign-in: on. **Confirm email: off.** Invitations, not email addresses, decide who gets in.
   - Minimum password length: 10.
   - Multi-factor (TOTP): enabled.

## 3. Put the web app online
1. In Cloudflare, create a **Pages** project from this repository.
2. Build command `pnpm build`, output folder `apps/web/dist`.
3. Add two variables. Both are in Supabase under Project Settings → API:

   | Name | Value |
   |---|---|
   | `VITE_API_URL` | Project URL |
   | `VITE_API_KEY` | **Publishable** key. Never the secret key |

4. After it deploys, copy the `https://….pages.dev` address into Supabase → Authentication → URL Configuration, as the Site URL and as a redirect URL.

## 4. Start using it
1. Open the address and create **your** account and household first. Only one household is allowed, so nobody else can create one after you.
2. Turn on two-step sign-in in Settings, ideally on two devices.
3. Invite your family from the Family screen and send each link privately.

**On iPhone:** open the address in Safari → Share → **Add to Home Screen**. Someone who was invited should open their link and join first, then add it, then sign in once more inside the installed app.

## If something goes wrong
| Problem | Fix |
|---|---|
| App can't connect after a quiet week | Supabase paused the project. Open the dashboard and resume it |
| Someone forgot their password | Reset email only reaches you unless a mail sender is connected. Change it for them in Supabase → Authentication → Users |
| Someone lost their authenticator | Supabase → Authentication → Users → remove their factor, after checking it is really them |
