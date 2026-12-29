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
  if (tables.getLastRow() === 0) {
    // Example numbers: change them to match the hall.
    const rows = [["Table", "Seats", "", "Show seats to guests?"]];
    for (let i = 1; i <= 10; i++) rows.push([i, 10, "", i === 1 ? "No" : ""]);
    tables.getRange(1, 1, rows.length, 4).setValues(rows);
    tables.getRange(1, 1, 1, 4).setFontWeight("bold");
    tables.getRange("D2").setDataValidation(list(["Yes", "No"]));
  }
  replies.getRange("C2:C1000").setDataValidation(list(["Yes", "No"]));
  replies.getRange("D2:D1000").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(tables.getRange("A2:A200"), true).build());
  drawChart();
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

function findSeat(name) {
  const tables = SpreadsheetApp.getActive().getSheetByName(TABLES);
  if (String(tables.getRange("D2").getValue()).trim().toLowerCase() !== "yes") return { ok: true, status: "closed" };

  const asked = words(clean(name, 100));
  if (asked.length < 2) return { ok: true, status: "full-name" };

  const guests = readReplies().filter((r) => r.attending === "yes");
  let found = guests.filter((g) => key(g.name) === key(name));
  if (!found.length) {
    found = guests.filter((g) => {
      const known = words(g.name);
      return asked.every((w) => known.includes(w)) || (known.length > 1 && known.every((w) => asked.includes(w)));
    });
  }
  if (!found.length) return { ok: true, status: "not-found" };
  if (found.length > 1) return { ok: true, status: "several" };
  if (!found[0].table) return { ok: true, status: "no-table" };
  // Only this guest's table goes back: never other guests' names.
  return { ok: true, status: "found", table: found[0].table, tables: readTables() };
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
    blocks.push({ title: "Table " + t.table, info: names.length + " of " + t.seats + " seats", names, full: names.length > t.seats });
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
