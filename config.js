// The web app address from Google Apps Script (it ends in /exec).
// While this is empty, the RSVP button opens the couple's Kovio page
// and the seat finder stays hidden.
const SHEET_URL = "";

async function askSheet(fields) {
  const response = await fetch(SHEET_URL, {
    method: "POST",
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(45000),
  });
  const result = await response.json();
  if (!result.ok) throw new Error(result.error);
  return result;
}
