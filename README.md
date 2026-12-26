# Planet of Combat Sports

Website for Planet of Combat Sports, a combat sports academy in New Delhi. Visitors see the weekly training schedule, the academy's address with a Google Maps link, and phone numbers to call. The owner's desk tracks members, monthly fees and reminders, and makes member ID cards.

## Features

- **Weekly schedule** with today's classes highlighted at the top of the page.
- **Location and contact**: address, Google Maps link, tap-to-call numbers.
- **Owner's desk** (open `/#desk`):
  - **Fees**: overdue, due this week and paid-up counts; *Mark paid* moves the due date on by a month; *WhatsApp reminder* opens a ready-written message for the owner to send.
  - **Members**: add, edit, search and delete members with discipline, height, weight, blood group, join date, monthly fee and next due date. Member IDs are given automatically (PCS-0001, PCS-0002, ...).
  - **ID cards**: a printable card with the member's ID, height, weight, blood group and the academy's address and numbers, downloadable as PNG.
  - **Backup**: download all members as a JSON file and restore them on any device.

## How data is stored

The site is fully static. Member details are stored in the browser's `localStorage` on the device where they are entered, so they never leave that device and other visitors cannot see them. Use **Backup** to keep a copy or to move members to another phone or computer.

## Editing the academy details and schedule

Everything public lives in [`config.js`](config.js): name, phone numbers, address, opening hours and the weekly schedule. Edit it, push to `main`, and Netlify redeploys. Set `sampleSchedule` to `false` once the timings are the real ones.

## Tech

Plain HTML, CSS and JavaScript, no build step. Canvas for the ID cards. Deployed on Netlify (`netlify.toml` publishes the repo root).

## Run locally

Open `index.html` in a browser, or run `npx serve .` and visit the printed address.
