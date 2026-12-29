const form = document.getElementById("seat-form");
const input = document.getElementById("seat-name");
const status = document.getElementById("seat-status");
const list = document.getElementById("seat-list");
const card = document.getElementById("seat-card");
const hall = document.getElementById("hall");
const COLUMNS = 3;
const STEP = 110;
const AISLE = 90;
const EDGE = 20;
const WIDTH = EDGE * 2 + STEP * COLUMNS * 2 + AISLE;
const MIDDLE = WIDTH / 2;
const FIRST_ROW = 205;
let plan = [];
let bottom = 0;

function draw(parent, tag, attributes, text) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}

// "Groom 4" sits on the right. Tables with no side are split between the two.
function arrange(tables) {
  const parsed = tables.map((t, i) => {
    const [, side, number] = t.table.match(/^(bride|groom)\D*(\w+)$/i) || [];
    return {
      ...t,
      side: side ? side.toLowerCase() : "",
      number: number || t.table,
      right: side ? side.toLowerCase() === "groom" : i >= Math.ceil(tables.length / 2),
    };
  });
  for (const right of [false, true]) {
    parsed.filter((t) => t.right === right).forEach((t, i) => {
      t.row = Math.floor(i / COLUMNS);
      t.column = i % COLUMNS;
      t.x = (right ? MIDDLE + AISLE / 2 : EDGE) + STEP * (t.column + 0.5);
      t.y = FIRST_ROW + STEP * t.row;
    });
  }
  return parsed;
}

function label(t) {
  return t.side ? `Table ${t.number}, ${t.side}’s side` : `Table ${t.table}`;
}

function drawHall() {
  const rows = Math.max(...plan.map((t) => t.row)) + 1;
  bottom = FIRST_ROW + STEP * (rows - 1) + 65;
  const svg = draw(hall, "svg", { viewBox: `0 0 ${WIDTH} ${bottom + 75}`, role: "img", "aria-label": "Plan of the hall, with the stage at the top and the entrance at the bottom" });

  draw(svg, "rect", { class: "top", x: MIDDLE - 210, y: 15, width: 420, height: 62 });
  draw(svg, "text", { class: "stage-text", x: MIDDLE, y: 46 }, "Stage");
  draw(svg, "rect", { class: "aisle", x: MIDDLE - 26, y: 105, width: 52, height: bottom - 105 });
  draw(svg, "text", { class: "walk-text", x: MIDDLE, y: (105 + bottom) / 2, transform: `rotate(-90 ${MIDDLE} ${(105 + bottom) / 2})` }, "Walkway");
  if (plan.some((t) => t.side)) {
    draw(svg, "text", { x: EDGE + (STEP * COLUMNS) / 2, y: 122 }, "Bride’s side");
    draw(svg, "text", { x: WIDTH - EDGE - (STEP * COLUMNS) / 2, y: 122 }, "Groom’s side");
  }
  draw(svg, "line", { class: "edge", x1: EDGE, x2: MIDDLE - 70, y1: bottom + 12, y2: bottom + 12 });
  draw(svg, "line", { class: "edge", x1: MIDDLE + 70, x2: WIDTH - EDGE, y1: bottom + 12, y2: bottom + 12 });
  draw(svg, "text", { x: MIDDLE, y: bottom + 50 }, "Entrance");

  for (const t of plan) {
    t.el = draw(svg, "g", { class: "table" });
    for (let i = 0; i < t.seats; i++) {
      const angle = (i / t.seats) * 2 * Math.PI - Math.PI / 2;
      draw(t.el, "circle", { class: "seat", style: `--i:${i}`, cx: t.x + 43 * Math.cos(angle), cy: t.y + 43 * Math.sin(angle), r: Math.min(5, 100 / t.seats) });
    }
    draw(t.el, "circle", { class: "top", cx: t.x, cy: t.y, r: 33 });
    draw(t.el, "text", { class: "number", x: t.x, y: t.y, ...(t.number.length > 3 && { style: "font-size:16px" }) }, t.number);
  }
}

function clearSeat() {
  hall.classList.remove("routed");
  hall.querySelectorAll(".route, .start").forEach((el) => el.remove());
  plan.forEach((t) => t.el.classList.remove("mine"));
  card.hidden = true;
}

const ORDER = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];

function showSeat(guest, button) {
  clearSeat();
  list.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === button));
  const mine = plan.find((t) => t.table === guest.table);
  const [title, text] = [card.querySelector("h2"), card.querySelector("p")];
  card.hidden = false;
  if (!mine) {
    title.textContent = "Table not chosen yet";
    text.textContent = `${guest.name}, you’re on the guest list. Please check again closer to the day.`;
    return;
  }
  // Rows are counted from the entrance, tables outward from the walkway.
  const rowsIn = Math.max(...plan.map((t) => t.row)) - mine.row;
  const along = mine.right ? mine.column : COLUMNS - 1 - mine.column;
  title.textContent = label(mine);
  text.textContent = `${guest.name}, walk in from the entrance and turn ${mine.right ? "right" : "left"} at the ${ORDER[rowsIn] || rowsIn + 1 + "th"} row. Yours is the ${ORDER[along]} table from the walkway.`;

  mine.el.classList.add("mine");
  hall.classList.add("routed");
  const svg = hall.querySelector("svg");
  const turn = mine.y + STEP / 2;
  draw(svg, "path", { class: "route", pathLength: 1, d: `M${MIDDLE} ${bottom + 12}V${turn}H${mine.x}V${mine.y + 40}` });
  draw(svg, "circle", { class: "start", cx: MIDDLE, cy: bottom + 12, r: 10 });
  if (matchMedia("(max-width: 800px)").matches) {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Next frame, once the card has its size; a tap’s own scrolling is over by then.
    requestAnimationFrame(() => card.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
  }
}

let latest = 0;
let timer;

async function search() {
  clearTimeout(timer);
  const mine = ++latest;
  const name = input.value.trim();
  clearSeat();
  list.replaceChildren();
  if (name.replace(/[^\p{L}]/gu, "").length < 3) {
    status.textContent = "Type at least three letters of your name.";
    return;
  }
  status.textContent = "Looking…";
  let result;
  try {
    result = await askSheet({ action: "seat", name });
  } catch {
    if (mine === latest) status.textContent = "Something went wrong while looking. Please try again.";
    return;
  }
  if (mine !== latest) return; // The guest has typed more since.
  const guests = result.guests || [];
  if (!guests.length) {
    status.textContent = result.status === "short"
      ? "Type at least three letters of your name, without Mr or Mrs."
      : "We couldn’t find that name. Try your surname, or call Grace on 0703 284 6033.";
    return;
  }
  status.textContent = guests.length === 1
    ? "We found you."
    : `We found ${result.more ? "more than " : ""}${guests.length} guests. Tap your name${result.more ? ", or type more of it" : ""}.`;
  for (const guest of guests) {
    const table = plan.find((t) => t.table === guest.table);
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    const who = document.createElement("strong");
    who.textContent = guest.name;
    const where = document.createElement("span");
    where.textContent = table ? label(table) : "Not chosen yet";
    button.append(who, where);
    button.addEventListener("click", () => showSeat(guest, button));
    item.append(button);
    list.append(item);
  }
  if (guests.length === 1) showSeat(guests[0], list.querySelector("button"));
}

input.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(search, 450);
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  search();
});

if (SHEET_URL) {
  askSheet({ action: "plan" }).then((result) => {
    if (result.status !== "open" || !result.tables.length) return;
    plan = arrange(result.tables);
    drawHall();
    document.getElementById("seat-intro").textContent = "Type your name and we’ll show you the way to your table.";
    document.getElementById("seat-board").hidden = false;
  }).catch(() => {}); // The "closer to the day" message stays.
}
