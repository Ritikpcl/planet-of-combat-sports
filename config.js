// Academy details and weekly schedule shown on the site.
// Edit this file to change them, then push to GitHub and the site updates.
// sampleSchedule: set to false once the timings below are the real ones.
// Days: Monday ... Sunday. Times are 24-hour (HH:MM).
// upiId: your UPI ID. Leave "" to hide the UPI box.
// upiName: the name payers see. upiQrImage: your own QR image file; leave "" to draw one from upiId.
// fees: the fee list shown on the site; "per" is the period. New members get the fee of their discipline.
// instagram: the page name without @, for the link in Contact and the last slide on the gym screen. Leave "" to hide both.
// notices: holiday or timing alerts shown at the top of the site. Example:
//   { "title": "Holiday", "text": "Academy closed on 1 Jan for New Year.", "from": "2026-12-28", "until": "2027-01-01" }
//   "from" and "until" are optional (YYYY-MM-DD); a notice hides itself after "until".
// Phone numbers, address, hours, fee amounts and the schedule can also be changed in the owner's desk.
// Once saved there, the desk's version is shown instead of the one below.
window.SITE = {
  "name": "Planet of Combat Sports",
  "phone": "9315639422, 8800637442",
  "address": "In front of Balaji Sweet, 40 Feet Road, Peer Baba Road Chowk, New Delhi, Delhi 110041",
  "hours": "",
  "upiId": "9315639422@ptyes",
  "upiName": "Gourav",
  "upiQrImage": "upi-qr.jpg",
  "instagram": "therisinggrind_",
  "notices": [],
  "fees": [
    { "name": "Pencak Silat", "amount": 1500, "per": "month" },
    { "name": "Kickboxing", "amount": 2000, "per": "month" },
    { "name": "MMA", "amount": 2000, "per": "month" }
  ],
  "sampleSchedule": true,
  "schedule": [
    {
      "day": "Monday",
      "start": "06:00",
      "end": "07:30",
      "cls": "Boxing",
      "coach": ""
    },
    {
      "day": "Monday",
      "start": "17:00",
      "end": "18:30",
      "cls": "Kickboxing",
      "coach": ""
    },
    {
      "day": "Monday",
      "start": "18:30",
      "end": "20:00",
      "cls": "MMA",
      "coach": ""
    },
    {
      "day": "Tuesday",
      "start": "06:00",
      "end": "07:30",
      "cls": "Strength and conditioning",
      "coach": ""
    },
    {
      "day": "Tuesday",
      "start": "17:00",
      "end": "18:30",
      "cls": "Boxing",
      "coach": ""
    },
    {
      "day": "Tuesday",
      "start": "18:30",
      "end": "20:00",
      "cls": "Muay Thai",
      "coach": ""
    },
    {
      "day": "Wednesday",
      "start": "06:00",
      "end": "07:30",
      "cls": "Boxing",
      "coach": ""
    },
    {
      "day": "Wednesday",
      "start": "17:00",
      "end": "18:30",
      "cls": "Kickboxing",
      "coach": ""
    },
    {
      "day": "Wednesday",
      "start": "18:30",
      "end": "20:00",
      "cls": "MMA",
      "coach": ""
    },
    {
      "day": "Thursday",
      "start": "06:00",
      "end": "07:30",
      "cls": "Strength and conditioning",
      "coach": ""
    },
    {
      "day": "Thursday",
      "start": "17:00",
      "end": "18:30",
      "cls": "Boxing",
      "coach": ""
    },
    {
      "day": "Thursday",
      "start": "18:30",
      "end": "20:00",
      "cls": "Wrestling",
      "coach": ""
    },
    {
      "day": "Friday",
      "start": "06:00",
      "end": "07:30",
      "cls": "Boxing",
      "coach": ""
    },
    {
      "day": "Friday",
      "start": "17:00",
      "end": "18:30",
      "cls": "Kickboxing",
      "coach": ""
    },
    {
      "day": "Friday",
      "start": "18:30",
      "end": "20:00",
      "cls": "MMA sparring",
      "coach": ""
    },
    {
      "day": "Saturday",
      "start": "07:00",
      "end": "09:00",
      "cls": "Open mat and sparring",
      "coach": ""
    },
    {
      "day": "Saturday",
      "start": "17:00",
      "end": "18:30",
      "cls": "Kids and teens",
      "coach": ""
    }
  ]
};
