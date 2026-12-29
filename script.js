// 10:00am in Nigeria (UTC+1), so the countdown is right in every time zone.
const START = new Date("2027-02-15T10:00:00+01:00");
const DAY_ENDS = new Date("2027-02-16T00:00:00+01:00");

const venue = ["venue-name", "venue-address"]
  .map((id) => document.getElementById(id).textContent.trim())
  .join(", ");

const directions = document.getElementById("directions");
directions.href =
  "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(venue);
directions.hidden = false;

const countdown = document.getElementById("countdown");
function tick() {
  const now = Date.now();
  const left = Math.ceil((START - now) / 1000);
  if (left > 0) {
    const units = {
      days: Math.floor(left / 86400),
      hours: Math.floor(left / 3600) % 24,
      minutes: Math.floor(left / 60) % 60,
      seconds: left % 60,
    };
    for (const [name, value] of Object.entries(units)) {
      const digits = countdown.querySelector(`[data-unit="${name}"]`);
      const text = String(value).padStart(2, "0");
      if (digits.textContent === text) continue;
      if (digits.textContent) rollDigit(digits);
      digits.textContent = text;
    }
    // Wake just after the next whole second so no number is skipped.
    setTimeout(tick, ((START - now) % 1000) + 5);
  } else {
    countdown.textContent = now < DAY_ENDS ? "Today is the day!" : "Thank you for celebrating with us.";
  }
  countdown.hidden = false;
}
tick();

const calendar = document.getElementById("calendar");
calendar.hidden = false;
calendar.addEventListener("click", () => {
  const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const escape = (s) => s.replace(/[\\;,]/g, "\\$&");
  const file = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Oreoluwa and Seyifunmi//Wedding//EN",
    "BEGIN:VEVENT", "UID:wedding-20270215@oreoluwa-and-seyifunmi",
    "DTSTAMP:" + stamp(new Date()), "DTSTART:" + stamp(START),
    "SUMMARY:Oreoluwa & Seyifunmi’s wedding",
    // Long lines are folded, as the calendar format requires.
    ("LOCATION:" + escape(venue)).replace(/(.{60})(?=.)/g, "$1\r\n "),
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  link.download = "oreoluwa-and-seyifunmi.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
