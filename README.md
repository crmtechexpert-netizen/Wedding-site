# Wedding-site

Wedding website for Oreoluwa and Seyifunmi, 15 February 2027, Ibadan.

Plain HTML, CSS and JavaScript with no build step. Open `index.html` in a browser, or upload the whole folder to any web host.

## Changing things

- **Venue:** edit `venue-name` and `venue-address` in `index.html`. The directions link and calendar entry follow automatically.
- **Date or time:** edit the text in `index.html` and `START` / `DAY_ENDS` in `script.js`.
- **RSVP and seating:** see below. Until `SHEET_URL` in `config.js` is set, the RSVP button opens the couple's Kovio page and the seat finder is hidden.
- **Colours:** at the top of `style.css`.

## RSVP form and seat chart

Replies and seats live in a private Google Sheet, never in this repository.

1. Create a blank Google Sheet, then open **Extensions > Apps Script**.
2. Replace everything there with `google-sheet/Code.gs` and save.
3. Choose `setup` in the toolbar, click **Run**, and allow access.
4. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**.
5. Put the web app URL (ending in `/exec`) in `config.js`.

In the sheet:

- **Replies:** one row per guest. Pick a table in the Table column. Guests who replied elsewhere can be typed in.
- **Tables:** one row per table, named `Bride 1`, `Groom 1` and so on, with its seats (leave blank if not known). Add or delete rows freely. The website draws them three to a row on each side, starting from the stage. The starting 20 tables a side, with 10 seats each, are only an example. Set "Show seats to guests?" to Yes when the plan is ready.
- **Seat chart:** redraws itself, showing each table and who still needs one.

After changing `Code.gs`, paste it in again, save, then **Deploy > Manage deployments > Edit > Version: New version > Deploy**. That keeps the same link.

Once seats are showing, anyone who types three letters of a name sees matching guests' names and tables.

## Before sharing

- [x] Venue confirmed: The lawHub Building.
- [ ] Correct the first FAQ answer on the Kovio page, which still names the Otunba Subomi Balogun Conference Center, UI Hotel.
- [ ] Confirm the order of events: traditional engagement, then reception at the same venue.
- [ ] Decide how guests get the bank details. They are left out on purpose, and guests are told to ask Grace or Oluwapelumi.
