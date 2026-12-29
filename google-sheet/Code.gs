// Wedding RSVPs and seating. Paste into Extensions > Apps Script in a Google
// Sheet, run "setup" once, then deploy as a web app. Steps are in README.md.

const REPLIES = "Replies";
const TABLES = "Tables";
const CHART = "Seat chart";
const COL = { name: 1, phone: 2, attending: 3, table: 4, note: 5, time: 6 };

function setup() {
  const book = SpreadsheetApp.getActive();
  const replies = book.getSheetByName(REPLIES) || book.insertSheet(REPLIES);
  const tables = book.getSheetByName(TABLES) || book.insertSheet(TABLES);
  if (!book.getSheetByName(CHART)) book.insertSheet(CHART);

  if (replies.getLastRow() === 0) {
    replies.getRange(1, 1, 1, 6).setValues([["Name", "Phone", "Attending", "Table", "Note", "Last reply"]]).setFontWeight("bold");
    replies.setFrozenRows(1);
  }
  if (tables.getLastRow() === 0 || isOldExample(tables, replies)) {
    // Example hall: add, remove or change rows once the real plan is known.
    // Seats can be left blank. Tables are drawn three to a row on each side,
    // starting from the stage.
    const show = String(tables.getRange("D2").getValue()) || "No";
    const rows = [["Table", "Seats", "", "Show seats to guests?"]];
    for (let i = 1; i <= 20; i++) rows.push(["Bride " + i, 10, "", ""]);
    for (let i = 1; i <= 20; i++) rows.push(["Groom " + i, 10, "", ""]);
    rows[1][3] = show;
    tables.getRange(1, 1, rows.length, 4).setValues(rows);
    tables.getRange(1, 1, 1, 4).setFontWeight("bold");
    tables.getRange("D2").setDataValidation(list(["Yes", "No"]));
  }
  replies.getRange("C2:C1000").setDataValidation(list(["Yes", "No"]));
  replies.getRange("D2:D1000").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(tables.getRange("A2:A200"), true).build());
  drawChart();
}

// True when an earlier sample was never given guests or its own numbers.
function isOldExample(tables, replies) {
  const rows = tables.getDataRange().getValues().slice(1);
  const names = rows.map((v) => String(v[0])).join();
  const count = (prefix, n) => Array.from({ length: n }, (_, i) => prefix + (i + 1));
  const samples = [count("", 10).join(), [...count("Bride ", 11), ...count("Groom ", 15)].join(),
    [...count("Bride ", 20), ...count("Groom ", 20)].join()];
  const used = replies.getDataRange().getValues().slice(1).some((v) => String(v[COL.table - 1]).trim());
  return samples.includes(names) && [7, 10, 20].some((n) => rows.every((v) => Number(v[1]) === n)) && !used;
}

function list(values) {
  return SpreadsheetApp.newDataValidation().requireValueInList(values, true).build();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Wedding").addItem("Refresh seat chart", "drawChart").addToUi();
}

function onEdit(e) {
  if ([REPLIES, TABLES].includes(e.range.getSheet().getName())) drawChart();
}

function doPost(e) {
  let result;
  try {
    const p = e.parameter;
    if (p.website) result = { ok: true }; // hidden field that only bots fill in
    else if (p.action === "rsvp") result = saveReply(p);
    else if (p.action === "plan") result = isOpen() ? { ok: true, status: "open", tables: readTables() } : { ok: true, status: "closed" };
    else if (p.action === "seat") result = findSeat(p.name);
    else result = { ok: false, error: "unknown" };
  } catch (err) {
    console.error(err);
    result = { ok: false, error: "server" };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function saveReply(p) {
  const name = clean(p.name, 100);
  const phone = clean(p.phone, 25);
  const attending = { yes: "Yes", no: "No" }[p.attending];
  if (words(name).length < 2 || phone.replace(/\D/g, "").length < 7 || !attending) {
    return { ok: false, error: "invalid" };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = SpreadsheetApp.getActive().getSheetByName(REPLIES);
    // The same person replying again updates their row and keeps their table.
    const same = readReplies().find((r) => key(r.name) === key(name) && phoneKey(r.phone) === phoneKey(phone));
    const row = same ? same.row : sheet.getLastRow() + 1;
    sheet.getRange(row, 1, 1, 6).setValues([[
      asText(name), asText(phone), attending,
      same && attending === "Yes" ? same.table : "",
      asText(clean(p.note, 1000)), new Date(),
    ]]);
    SpreadsheetApp.flush();
    // A drawing problem must not tell a guest that a saved reply failed.
    try { drawChart(); } catch (err) { console.error(err); }
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

function isOpen() {
  const value = SpreadsheetApp.getActive().getSheetByName(TABLES).getRange("D2").getValue();
  return String(value).trim().toLowerCase() === "yes";
}

// Guests who said yes and whose names start with what was typed. Only names
// and tables go back: never phone numbers or notes.
function findSeat(name) {
  if (!isOpen()) return { ok: true, status: "closed" };
  const asked = words(clean(name, 100));
  if (asked.join("").length < 3) return { ok: true, status: "short" };
  const found = readReplies().filter((g) => {
    if (g.attending !== "yes") return false;
    const known = words(g.name);
    return asked.every((w) => known.some((k) => k.startsWith(w)));
  }).sort((a, b) => a.name.localeCompare(b.name));
  return {
    ok: true,
    status: "matches",
    guests: found.slice(0, 8).map((g) => ({ name: g.name, table: g.table })),
    more: found.length > 8,
  };
}

function readReplies() {
  return SpreadsheetApp.getActive().getSheetByName(REPLIES).getDataRange().getValues()
    .map((v, i) => ({
      row: i + 1,
      name: String(v[COL.name - 1]).trim(),
      phone: String(v[COL.phone - 1]),
      attending: String(v[COL.attending - 1]).trim().toLowerCase(),
      table: String(v[COL.table - 1]).trim(),
    }))
    .slice(1).filter((r) => r.name);
}

function readTables() {
  return SpreadsheetApp.getActive().getSheetByName(TABLES).getDataRange().getValues().slice(1)
    .filter((v) => String(v[0]).trim())
    .map((v) => ({ table: String(v[0]).trim(), seats: Number(v[1]) || 0 }));
}

// Redraws the "Seat chart" tab: who sits where, and who still needs a table.
function drawChart() {
  const guests = readReplies().filter((r) => r.attending === "yes");
  const tables = readTables();
  const known = tables.map((t) => t.table);
  const waiting = guests.filter((g) => !known.includes(g.table));

  const blocks = [{ title: "Needs a table", info: waiting.length + " guests", names: waiting.map((g) => g.name), full: false }];
  tables.forEach((t) => {
    const names = guests.filter((g) => g.table === t.table).map((g) => g.name);
    blocks.push({ title: /^\d/.test(t.table) ? "Table " + t.table : t.table, info: names.length + (t.seats ? " of " + t.seats + " seats" : " guests"), names, full: t.seats > 0 && names.length > t.seats });
  });

  const sheet = SpreadsheetApp.getActive().getSheetByName(CHART);
  sheet.clear();
  const across = 5;
  let top = 1;
  for (let i = 0; i < blocks.length; i += across) {
    const group = blocks.slice(i, i + across);
    const height = 2 + Math.max(...group.map((b) => b.names.length));
    const grid = [];
    for (let r = 0; r < height; r++) {
      grid.push(group.map((b) => asText([b.title, b.info, ...b.names][r] || "")));
    }
    sheet.getRange(top, 1, height, group.length).setValues(grid);
    sheet.getRange(top, 1, 1, group.length).setFontWeight("bold").setBackground("#fbe3eb");
    group.forEach((b, c) => {
      if (b.full) sheet.getRange(top + 1, c + 1).setBackground("#f4b6b6").setValue(b.info + " (too many)");
    });
    top += height + 1;
  }
  sheet.setColumnWidths(1, across, 190);
}

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

// The leading apostrophe stops Sheets reading a guest's text as a formula.
function asText(value) {
  return value ? "'" + value : "";
}

function words(name) {
  return String(name || "").normalize("NFD").replace(/[\u0300-\u036f'’-]/g, "").toLowerCase()
    .split(/[^a-z]+/).filter((w) => w && !["mr", "mrs", "miss", "ms", "dr", "chief"].includes(w));
}

function key(name) {
  return words(name).sort().join(" ");
}

function phoneKey(phone) {
  return String(phone).replace(/\D/g, "").slice(-10);
}
