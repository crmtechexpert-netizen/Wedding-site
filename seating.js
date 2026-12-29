if (SHEET_URL) {
  const form = document.getElementById("seat-form");
  const status = document.getElementById("seat-status");
  const wrap = document.getElementById("hall-wrap");
  const button = form.querySelector("button");
  document.getElementById("seat-closed").hidden = true;
  form.hidden = false;

  const messages = {
    closed: "The seating plan isn’t ready yet. Please check again closer to the day.",
    "full-name": "Please enter your first name and surname.",
    "not-found": "We couldn’t find that name. Try it exactly as you wrote it on your RSVP, or call Grace on 0703 284 6033.",
    several: "More than one guest matches that name. Add your other names, or call Grace on 0703 284 6033.",
    "no-table": "You’re on the guest list, but your table isn’t chosen yet. Please check again closer to the day.",
  };

  const svg = (tag, attributes) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
    return el;
  };

  function drawTable({ table, seats }, mine) {
    const item = document.createElement("li");
    if (mine) item.className = "mine";
    const picture = svg("svg", { viewBox: "0 0 120 120", role: "img", "aria-label": `Table ${table}${mine ? ", your table" : ""}` });
    for (let i = 0; i < seats; i++) {
      const angle = (i / seats) * 2 * Math.PI - Math.PI / 2;
      picture.append(svg("circle", { class: "seat", style: `--i:${i}`, cx: 60 + 50 * Math.cos(angle), cy: 60 + 50 * Math.sin(angle), r: Math.min(7, 130 / seats) }));
    }
    picture.append(svg("circle", { class: "top", cx: 60, cy: 60, r: 36 }));
    const label = svg("text", { x: 60, y: 60, "text-anchor": "middle", "dominant-baseline": "central", "font-size": table.length > 3 ? 13 : 26 });
    label.textContent = table;
    picture.append(label);
    item.append(picture);
    if (mine) item.append("Your table");
    return item;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    button.textContent = "Looking…";
    wrap.hidden = true;
    status.className = "status";
    status.textContent = "";
    try {
      const result = await askSheet({ action: "seat", name: form.elements.name.value });
      if (result.status === "found") {
        status.textContent = `You’re at table ${result.table}.`;
        status.classList.add("found");
        document.getElementById("hall").replaceChildren(
          ...result.tables.map((t) => drawTable(t, t.table === result.table)));
        wrap.hidden = false;
      } else {
        status.textContent = messages[result.status];
      }
    } catch {
      status.textContent = "Something went wrong while looking. Please try again.";
      status.classList.add("problem");
    } finally {
      button.disabled = false;
      button.textContent = "Find my table";
    }
  });
}
