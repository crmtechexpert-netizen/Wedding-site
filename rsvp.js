if (SHEET_URL) {
  const form = document.getElementById("rsvp-form");
  const status = document.getElementById("rsvp-status");
  const button = form.querySelector("button");
  document.getElementById("rsvp-kovio").hidden = true;
  form.hidden = false;
  document.querySelectorAll(".seat-link").forEach((a) => (a.hidden = false));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(form));
    status.className = "status";
    if (fields.name.trim().split(/\s+/).length < 2) {
      status.textContent = "Please enter your first name and surname.";
      status.classList.add("problem");
      form.elements.name.focus();
      return;
    }
    button.disabled = true;
    button.textContent = "Sending…";
    status.textContent = "";
    try {
      await askSheet({ ...fields, action: "rsvp" });
      const done = document.getElementById("rsvp-done");
      done.querySelector("h3").textContent =
        fields.attending === "yes" ? "Thank you, we’ll see you there!" : "Thank you for letting us know.";
      done.querySelector("p").textContent =
        fields.attending === "yes"
          ? "Your place is saved. If your plans change, send the form again with the same name and phone number."
          : "We’ll miss you on the day. If your plans change, send the form again with the same name and phone number.";
      form.hidden = true;
      done.hidden = false;
      done.focus();
      if (fields.attending === "yes") throwConfetti(done);
    } catch {
      status.textContent = "We couldn’t confirm your reply was saved. Please try again, or call Grace or Oluwapelumi.";
      status.classList.add("problem");
    } finally {
      button.disabled = false;
      button.textContent = "Send RSVP";
    }
  });
}
