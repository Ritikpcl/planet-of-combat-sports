# Planet of Combat Sports

Live at **https://planet-of-combat-sports.vercel.app**

Website for Planet of Combat Sports, a combat sports academy in New Delhi. Visitors see the weekly training schedule, the academy's address with a Google Maps link, and phone numbers to call. The owner's desk tracks members, monthly fees and reminders, and makes member ID cards.

## The look

The public site stands in a 3D gym with a fighter who moves. Scrolling moves the camera, dragging turns it, and picking a style or a fee changes his gear and moves. All of it is in `gym/`:

- `scene.js`: the room, the fighter, his moves and the camera. `ui.js`: starts it and ties it to scroll, drag, fees and the join form. `style.css`: the public pages.
- The rest are the packed models, textures and the three.js library, about 3 MB for a phone. A still picture shows first, and stays when 3D can't run. Visitors who ask for less motion get a scene that doesn't move by itself.
- Everything on the page, the join form included, works without the 3D.
- The screen on the gym wall shows the logo. A tap plays a short silent film (`win.mp4`, `win_s.mp4` for phones) between showings of the logo, ending on an Instagram slide; the next tap stops it. The page name is `instagram` in `config.js`.
- The owner's desk has its own styles inside `index.html` and doesn't load the 3D.

Credits: body and skin from MakeHuman (CC0), the head from the Microsoft Rocketbox avatar library (MIT, notice in `gym/lib/ROCKETBOX-LICENSE.txt`), three.js and meshoptimizer (MIT), Saira and Manrope (SIL Open Font License). The gym, gloves, shorts, moves and lettering were made for this site.

## Features

**For visitors**
- **Join form**: name, mobile, discipline, height, weight, blood group, a note and an optional photo. Sign-ups go to the owner's desk for approval.
- **Weekly schedule**, one day at a time, with today's classes at the top of the page.
- **Notice board** for holidays, festival timings and maintenance. Notices hide themselves after their end date.
- **Fees and renewal**: monthly fee for each discipline (Pencak Silat, Kickboxing, MMA), "Pay at the Combat Desk", plus a UPI box with a QR code and an "Open UPI app" button once a UPI ID is set.
- **Location and contact**: address, Google Maps link, tap-to-call numbers and an "Ask a question on WhatsApp" button.

**Owner's desk** (open `/#desk`, locked with a passcode)
- **New sign-ups**: approve a website sign-up to give it a member ID, set the fee from the discipline and start a one-month plan, or reject it.
- **Fees**: expired, ending-in-7-days and active counts, money collected this month, and a daily list of members whose plan ends in 7, 3 or 1 days (or has ended) with a one-tap WhatsApp reminder that is marked as sent. Inactive members are left out.
- **Payments and receipts**: record a payment for 1, 3, 6 or 12 months; the plan end date moves on automatically; a numbered receipt (R-0001, ...) downloads as PNG or goes to the member on WhatsApp. Full payment history per member.
- **Receipts**: every receipt for the dates picked (last 3 months, this month, last month, or any span of up to 3 months), for all members or one. Each downloads as PNG, or all of them as one PDF with a receipt on each page.
- **Attendance**: check members in by ID or by scanning the QR code on their ID card (camera scanning works where the browser supports it, such as Chrome on Android); today's check-ins; a monthly visit calendar with visit count and streak.
- **Plan pause**: pause a member's plan and resume it later; the paused days are added to the end date.
- **Members**: add, edit and search members with discipline, height, weight, blood group, join date, monthly fee and plan end date. A badge shows only when renewal is close.
- **Deactivate**: takes the place of deleting. An inactive member is dimmed at the end of the list, with no fee reminders, counts, ID card or check-in, and keeps their payments, receipts, attendance and photo. *Make active* brings them back. Nothing in the desk deletes a member; only a sign-up that was never approved can be removed, with Reject.
- **ID cards**: the member's photo (taken with the phone camera or picked from the gallery, shrunk to a small JPEG before saving), member ID, height, weight, blood group, validity, the academy's address and numbers, and a check-in QR code. Downloads as PNG.
- **Site details**: the owner changes what visitors see, with no code change:
  - *Classes on one day*: for today or a date in the next three months, cancel a class, move its time, change the coach or add an extra class. The weekly schedule stays the same, and "Go back to the weekly schedule" removes the change. Visitors see it under Today's classes on that day, and in the weekly schedule once the date is less than a week away.
  - *Weekly schedule*: add, change or remove classes. The first save removes the "sample timings" note.
  - *Fee amounts*: apply to the site and to members added from then on. Existing members keep the fee saved on their own record.
  - *Contact details*: up to three phone numbers, address and opening hours. ID cards, receipts and the WhatsApp and call buttons use them too.
- **Download data**: an Excel file (.xlsx) with the sheets Members, Payments, Attendance, Pauses and Read me. The desk shows a reminder when the last download is more than 7 days old. Photos and site details are not in the file.
- **Upload data**: takes the same Excel file back.
  - Members are matched by Member ID (`PCS-0001`) and get what the file says. A new ID adds a member. Members who aren't in the file stay as they are.
  - An empty box or a missing column keeps what is saved. Photos always stay.
  - Payments are matched by receipt number and new ones are added; attendance dates and pauses are only ever added. Status (Active or Inactive) is in the Members sheet.
  - The desk lists every change, new member and row it can't use, with the reason, before anything is saved. Rows with a problem are left out and the rest can be saved.
  - The old JSON backup files are not accepted.

## How data is stored

Members, payments, attendance and photos live in a Supabase database (one `members` table, see [`supabase/schema.sql`](supabase/schema.sql)). The browser never talks to Supabase directly: the Vercel functions in `api/` do (shared code in `api/_lib/`), using the secret key from Vercel's environment variables. An inactive member has the date in `data.inactive`; the table's `status` column only tells sign-ups (`pending`) from members (`active`). Row level security is on with no policies, so the public key can read nothing.

- `api/register.js`: public sign-up, saved as a pending member.
- `api/check-pin.js`: checks the desk passcode and returns a 12-hour desk token.
- `api/desk.js`: list and save members, save an Excel upload (`api/_lib/upload.js` puts only the changed details on top of each saved record), delete a sign-up that is still pending, and read and save the site details; needs the desk token.
- `api/site.js`: public, read only: the saved site details (contact, fee amounts, schedule, one-day changes) and never member data.
- `api/health.js`: returns only `{ ok }`, for a quick check that the desk is ready.

The site details sit in one extra row of the same table, with the id `site:settings`. Member ids can't contain a colon, so saving or uploading members can't touch it, and the member list leaves it out. It is not part of the downloaded data file. Values are checked on the server (`api/_lib/site.js`), and a save from a screen that is out of date is refused instead of undoing a newer one. If you ever roll back to a version from before December 28, 2026, that row would show up as a member with no name; leave it there.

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

The owner changes phone numbers, address, opening hours, fee amounts, the weekly schedule and single days in the desk, under **Site details**. Once saved there, those win over [`config.js`](config.js), section by section.

`config.js` holds the starting values, which show when nothing is saved yet or the saved details can't be reached. It is also the only place for the academy name, UPI details, notices, and the list of disciplines and their fee period. Edit it and push to `main`; Vercel redeploys the live site.

## Tech

Plain HTML, CSS and JavaScript with no build step, plus Vercel serverless functions (no npm dependencies) and Supabase. Canvas for ID cards and receipts. QR codes use [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), bundled in `vendor/`. Excel files use [ExcelJS](https://github.com/exceljs/exceljs) 4.4.0 (MIT), also in `vendor/`; it and `desk-data.js` load only inside the desk, never for visitors. Hosted on Vercel as a static site from the repo root; every push to `main` updates it.

## Run locally

Open `index.html` in a browser, or run `npx serve .` and visit the printed address.

## Not built yet

Members logging in to see their own plan, history and receipts; reminders sent automatically (push, SMS or WhatsApp Business API); online payments with a "Renew plan" button (a gateway such as Razorpay); members sending pause requests or queries from the app; class booking with waitlist and reschedule.
