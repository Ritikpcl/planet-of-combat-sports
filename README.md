# Planet of Combat Sports

Live at **https://planet-of-combat-sports.vercel.app**

Website for Planet of Combat Sports, a combat sports academy in New Delhi. Visitors see the weekly training schedule, the academy's address with a Google Maps link, and phone numbers to call. The owner's desk tracks members, monthly fees and reminders, and makes member ID cards.

## Features

**For visitors**
- **Weekly schedule** with today's classes at the top of the page.
- **Notice board** for holidays, festival timings and maintenance. Notices hide themselves after their end date.
- **Fees and renewal**: monthly fee for each discipline (Pencak Silat, Kickboxing, MMA), "Pay at the Combat Desk", plus a UPI box with a QR code and an "Open UPI app" button once a UPI ID is set.
- **Location and contact**: address, Google Maps link, tap-to-call numbers and an "Ask a question on WhatsApp" button.

**Owner's desk** (open `/#desk`, locked with a PIN)
- **Fees**: expired, ending-in-7-days and active counts, money collected this month, and a daily list of members whose plan ends in 7, 3 or 1 days (or has ended) with a one-tap WhatsApp reminder that is marked as sent.
- **Payments and receipts**: record a payment for 1, 3, 6 or 12 months; the plan end date moves on automatically; a numbered receipt (R-0001, ...) downloads as PNG or goes to the member on WhatsApp. Full payment history per member.
- **Attendance**: check members in by ID or by scanning the QR code on their ID card (camera scanning works where the browser supports it, such as Chrome on Android); today's check-ins; a monthly visit calendar with visit count and streak.
- **Plan pause**: pause a member's plan and resume it later; the paused days are added to the end date.
- **Members**: add, edit, search and delete members with discipline, height, weight, blood group, join date, monthly fee and plan end date. A badge shows only when renewal is close.
- **ID cards**: member ID, height, weight, blood group, validity, the academy's address and numbers, and a check-in QR code. Downloads as PNG.
- **Backup**: download everything (members, payments, attendance) as a JSON file and restore it on any device.

## How data is stored

The site is fully static. Member details are stored in the browser's `localStorage` on the device where they are entered, so they never leave that device and other visitors cannot see them. Use **Backup** to keep a copy or to move members to another phone or computer.

## Desk PIN

The first time the desk is opened in a browser, it asks the owner to set a 4 to 8 digit PIN. Only a salted PBKDF2 hash is stored in that browser; the PIN is never in the code or the repo. The desk asks for it again in each new browser session, can be locked by hand, and the PIN can be changed in the Backup tab. *Forgot PIN* resets the device: it removes the PIN and the data saved in that browser, which can then be brought back with *Restore from backup*. As a static site with no server, the PIN keeps casual visitors out; it is not strong security.

## Editing the academy details and schedule

Everything public lives in [`config.js`](config.js): name, phone numbers, address, opening hours, fees, UPI ID, notices and the weekly schedule. Edit it and push to `main`; Vercel redeploys the live site. Set `sampleSchedule` to `false` once the timings are the real ones.

## Tech

Plain HTML, CSS and JavaScript, no build step. Canvas for ID cards and receipts. QR codes use [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), bundled in `vendor/`. Hosted on Vercel as a static site from the repo root; every push to `main` updates it.

## Run locally

Open `index.html` in a browser, or run `npx serve .` and visit the printed address.

## What would need a backend

These need member accounts and data shared across devices, so they are not in this static version: members logging in to see their own plan, history and receipts; reminders sent automatically (push, SMS or WhatsApp Business API); online payments with a "Renew plan" button (a gateway such as Razorpay); members sending pause requests or queries from the app; class booking with waitlist and reschedule.
