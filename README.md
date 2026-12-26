# Planet of Combat Sports

Live at **https://planet-of-combat-sports.vercel.app**

Website for Planet of Combat Sports, a combat sports academy in New Delhi. Visitors see the weekly training schedule, the academy's address with a Google Maps link, and phone numbers to call. The owner's desk tracks members, monthly fees and reminders, and makes member ID cards.

## Features

**For visitors**
- **Join form**: name, mobile, discipline, height, weight, blood group, a note and an optional photo. Sign-ups go to the owner's desk for approval.
- **Weekly schedule** with today's classes at the top of the page.
- **Notice board** for holidays, festival timings and maintenance. Notices hide themselves after their end date.
- **Fees and renewal**: monthly fee for each discipline (Pencak Silat, Kickboxing, MMA), "Pay at the Combat Desk", plus a UPI box with a QR code and an "Open UPI app" button once a UPI ID is set.
- **Location and contact**: address, Google Maps link, tap-to-call numbers and an "Ask a question on WhatsApp" button.

**Owner's desk** (open `/#desk`, locked with a passcode)
- **New sign-ups**: approve a website sign-up to give it a member ID, set the fee from the discipline and start a one-month plan, or reject it.
- **Fees**: expired, ending-in-7-days and active counts, money collected this month, and a daily list of members whose plan ends in 7, 3 or 1 days (or has ended) with a one-tap WhatsApp reminder that is marked as sent.
- **Payments and receipts**: record a payment for 1, 3, 6 or 12 months; the plan end date moves on automatically; a numbered receipt (R-0001, ...) downloads as PNG or goes to the member on WhatsApp. Full payment history per member.
- **Attendance**: check members in by ID or by scanning the QR code on their ID card (camera scanning works where the browser supports it, such as Chrome on Android); today's check-ins; a monthly visit calendar with visit count and streak.
- **Plan pause**: pause a member's plan and resume it later; the paused days are added to the end date.
- **Members**: add, edit, search and delete members with discipline, height, weight, blood group, join date, monthly fee and plan end date. A badge shows only when renewal is close.
- **ID cards**: the member's photo (taken with the phone camera or picked from the gallery, shrunk to a small JPEG before saving), member ID, height, weight, blood group, validity, the academy's address and numbers, and a check-in QR code. Downloads as PNG.
- **Backup**: *Save backup to Google Drive* opens the phone's share sheet with the backup file so it can be saved to Drive (browsers that can't share files download it instead); *Download backup* saves it locally. Backups include members, photos, payments and attendance and restore on any device. The desk shows a reminder when the last backup is more than 7 days old.

## How data is stored

Members, payments, attendance and photos live in a Supabase database (one `members` table, see [`supabase/schema.sql`](supabase/schema.sql)). The browser never talks to Supabase directly: the Vercel functions in `api/` do (shared code in `api/_lib/`), using the secret key from Vercel's environment variables. Row level security is on with no policies, so the public key can read nothing.

- `api/register.js`: public sign-up, saved as a pending member.
- `api/check-pin.js`: checks the desk passcode and returns a 12-hour desk token.
- `api/desk.js`: list, save, delete and import members; needs the desk token.
- `api/health.js`: returns only `{ ok }`, for a quick check that the desk is ready.

`.vercelignore` keeps this README and the SQL file off the live site, and the page itself shows no setup details.

The desk also keeps a copy in the browser, so it keeps working offline; changes are sent to the database when the connection is back. Until the database is connected, everything is saved only in the browser, as before.

### Connecting the database (one time)

1. Create a free project at supabase.com.
2. In the project, open **SQL Editor**, paste the contents of `supabase/schema.sql` and press **Run**.
3. In **Project Settings > API Keys** (or **API**), copy the **Project URL** and the **secret** key (called `service_role` on older projects).
4. In Vercel, open this project's **Settings > Environment Variables** and add, for Production:
   - `SUPABASE_URL` = the Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = the secret key
   - `DESK_PIN` = the desk passcode
5. Redeploy. If members were saved in a browser before, the desk offers to upload them.

## Desk passcode

The desk asks for a passcode once per browser session and can be locked by hand. The passcode is never in this repo: it is the `DESK_PIN` environment variable in the Vercel project, checked by the serverless function [`api/check-pin.js`](api/check-pin.js). A leading `#`, spaces and capital letters are ignored. After 5 wrong tries the desk waits 30 seconds.

To set or change it: Vercel > the project > Settings > Environment Variables > add `DESK_PIN` (Production) > save, then redeploy.

The passcode guards the desk and its database calls; anyone who knows it can read and change member data, so keep it private.

## Editing the academy details and schedule

Everything public lives in [`config.js`](config.js): name, phone numbers, address, opening hours, fees, UPI ID, notices and the weekly schedule. Edit it and push to `main`; Vercel redeploys the live site. Set `sampleSchedule` to `false` once the timings are the real ones.

## Tech

Plain HTML, CSS and JavaScript with no build step, plus Vercel serverless functions (no npm dependencies) and Supabase. Canvas for ID cards and receipts. QR codes use [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), bundled in `vendor/`. Hosted on Vercel as a static site from the repo root; every push to `main` updates it.

## Run locally

Open `index.html` in a browser, or run `npx serve .` and visit the printed address.

## Not built yet

Members logging in to see their own plan, history and receipts; reminders sent automatically (push, SMS or WhatsApp Business API); online payments with a "Renew plan" button (a gateway such as Razorpay); members sending pause requests or queries from the app; class booking with waitlist and reschedule.
