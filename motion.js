// Movement is decoration: the page is complete without this file, and
// nothing here runs for people whose device asks for reduced motion.
const motionOK = matchMedia("(prefers-reduced-motion: no-preference)").matches;

if (motionOK && "IntersectionObserver" in window) {
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove("waiting");
      seen.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -12% 0px" });

  document.querySelectorAll(".weave, .invite h2, .families, .story-photos figure, .day ol, .cloth, .courses").forEach((el) => {
    el.classList.add("moves");
    // Only things still below the screen wait; nothing in view disappears.
    if (el.getBoundingClientRect().top > innerHeight) {
      el.classList.add("waiting");
      seen.observe(el);
    }
  });
}

// A digit slides into place when it changes.
function rollDigit(el) {
  if (!motionOK) return;
  el.animate(
    [{ transform: "translateY(-0.3em)", opacity: 0.2 }, { transform: "none", opacity: 1 }],
    { duration: 260, easing: "cubic-bezier(.2,.8,.3,1)" });
}

// Snippets of navy, pink and white cloth, thrown when a guest says yes.
function throwConfetti(from) {
  if (!motionOK) return;
  const box = from.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  const flights = [];
  for (let i = 0; i < 70; i++) {
    const bit = document.createElement("i");
    bit.style.left = box.left + box.width / 2 + "px";
    bit.style.top = Math.min(Math.max(box.top, 80), innerHeight * 0.7) + "px";
    layer.append(bit);
    const x = (Math.random() - 0.5) * Math.min(innerWidth, 900);
    const up = -80 - Math.random() * 260;
    const spin = (Math.random() - 0.5) * 1080;
    flights.push([bit, [
      { transform: "none", opacity: 1, easing: "cubic-bezier(.1,.7,.4,1)" },
      { transform: `translate(${x * 0.7}px, ${up}px) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.3, easing: "cubic-bezier(.5,0,.8,.6)" },
      { transform: `translate(${x}px, ${innerHeight * 0.75}px) rotate(${spin}deg)`, opacity: 0 },
    ]]);
  }
  document.body.append(layer);
  const done = flights.map(([bit, frames]) =>
    bit.animate(frames, { duration: 2000 + Math.random() * 1200, fill: "forwards" }).finished);
  Promise.allSettled(done).then(() => layer.remove());
}
