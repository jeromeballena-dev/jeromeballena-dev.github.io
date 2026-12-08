// cover scale: layers are authored for 1440x900; scale so the scene always fills the screen
function setScale() {
  const w = window.innerWidth, h = window.innerHeight;
  const small = w <= 768 || h <= 500;
  let s = 1;
  if (small) s = Math.min(1, Math.max(h / 900, w / 1440) * 1.06);
  const root = document.documentElement.style;
  root.setProperty("--s", s.toFixed(4));
  root.setProperty("--cx", small ? "55px" : "0px");
}
setScale();
window.addEventListener("resize", () => { setScale(); cacheLefts(); update(window.innerWidth / 2 + xvalue); });

const parallax_el = document.querySelectorAll(".parallax");

// each layer's left only changes on resize: read it once here, not on every mousemove
function cacheLefts() {
  parallax_el.forEach((el) => { el._left = parseFloat(getComputedStyle(el).left); });
}
cacheLefts();

// coalesce pointer events into one update per animation frame
let pendingCursor = null;
function requestUpdate(cursorPosition) {
  if (pendingCursor === null) {
    requestAnimationFrame(() => { const c = pendingCursor; pendingCursor = null; update(c); });
  }
  pendingCursor = cursorPosition;
}

let xvalue = 0,
  yvalue = 0;

let rotatedegree = 0;

// layers start low (translateY 0%) and rise to -50% on mouse activity once their own pop-in has finished
function rise() {
  let any = false;
  parallax_el.forEach((el) => {
    if (el._popped && !el._risen) { el._risen = true; any = true; }
  });
  if (any) requestUpdate(window.innerWidth / 2 + xvalue);
}

let lastCursor = 0;
function update(cursorPosition){
    lastCursor = cursorPosition;
    parallax_el.forEach((el) => place(el, cursorPosition));
}

function place(el, cursorPosition){
    let speedx = el.dataset.speedx;
    let speedy = el.dataset.speedy;
    let speedz = el.dataset.speedz;
    let rotatespeed=el.dataset.rotation;
   
    let isInLeft =
      el._left < window.innerWidth / 2 ? 1 : -1;

    let zvalue =
      (cursorPosition - el._left) * isInLeft * 0.1;

    el.style.transform = `translateX(calc(-50% + ${xvalue * speedx}px)) 
    translateY(calc(${el._risen ? "-50%" : "0%"} + ${yvalue * speedy}px)) 
    perspective(2300px) translateZ(${zvalue * speedz}px) 
    rotateY(${rotatedegree*rotatespeed}deg) `;
}

// gsap rewrites the transform with its own function list; a transition that starts from that list can't interpolate
// function by function and falls back to matrix blends, which keep every layer restyled each frame while the mouse moves.
// Once a layer's own pop-in is over, write our own transform back with no transition so later transitions match.
function settle(el) {
  el.style.transition = "none";
  place(el, lastCursor);
  void el.offsetHeight;
  el.style.transition = "";
}

["mouseover", "pointerenter", "mousedown", "click", "wheel"].forEach((ev) =>
  window.addEventListener(ev, () => rise(), { passive: true })
);

window.addEventListener("mousemove", (e) => {
  xvalue = e.clientX - window.innerWidth / 2;
  yvalue = e.clientY - window.innerHeight / 2;
   rotatedegree = (xvalue / (window.innerWidth / 2)) * 20;

   rise();
   requestUpdate(e.clientX);

});



// gsap library for animation 

// load gate: start the original intro only once every image and font is ready
let started = false;
function startIntro() {
  if (started) return;
  started = true;

// write the low transform and the hidden start state now, with no transition, so they are settled before the reveal
parallax_el.forEach((el) => { el.style.transition = "none"; });
update(0);
gsap.set(".parallax", { opacity: 0, scale: 1.2 });
void document.body.offsetHeight;
parallax_el.forEach((el) => { el.style.transition = ""; });

let tl = gsap.timeline();

tl.set(".parallax", { opacity: 0, scale: 1.2 })
  .addLabel("pop");

// same random stagger as before, one tween per layer so each layer knows when its own pop-in ends
const popDelay = gsap.utils.distribute({ amount: 2, from: "random" });
parallax_el.forEach((el, i, all) => {
  tl.to(el, {
    opacity: 1,
    scale: 1,
    duration: 1.5,
    ease: "power2.out",
    onComplete: () => { settle(el); el._popped = true; el._poppedAt = performance.now(); },
  }, "pop+=" + popDelay(i, el, all));
});

tl
  .from(
    ".text h2",
    {
      x: -300,
      opacity: 0,
      duration: 1,
      ease: "back.out(1.7)",
    },
    "-=1"
  )
  .from(
    ".text h1",
    {
      x: 300,
      opacity: 0,
      duration: 1,
      ease: "back.out(1.7)",
    },
    "-=0.8"
  );

  // touch has no hover: when the intro ends, each layer rises with its own pop-in timing
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  tl.eventCallback("onComplete", () => {
    if (!coarse) return;
    const els = Array.from(parallax_el).filter((el) => el._popped);
    const first = Math.min(...els.map((el) => el._poppedAt));
    els.forEach((el) => setTimeout(() => {
      if (el._risen) return;
      el._risen = true;
      update(window.innerWidth / 2 + xvalue);
    }, el._poppedAt - first));
  });
  if (coarse) window.addEventListener("touchstart", rise, { once: true, passive: true });

  // hold the timeline while hidden so the 0.45s CSS transition from the initial
  // state to opacity 0 / scale 1.2 settles unseen, then reveal and play
  tl.pause();
  setTimeout(() => {
    document.documentElement.classList.add("ready");
    tl.play();
  }, 600);
}

const imgsReady = Array.from(document.querySelectorAll("main img")).map((img) =>
  img.decode().catch(() => {})
);
Promise.race([
  Promise.all([...imgsReady, document.fonts.ready]),
  new Promise((r) => setTimeout(r, 8000)),
]).then(startIntro);


// header: hamburger toggle (small screens)
const headerEl = document.querySelector("header");
const burger = document.querySelector(".hamburger a");
burger.setAttribute("aria-label", "Menu");
burger.setAttribute("aria-expanded", "false");
burger.addEventListener("click", (e) => {
  e.preventDefault();
  const open = headerEl.classList.toggle("open");
  burger.setAttribute("aria-expanded", String(open));
});

// touch: tilt drives the same update() as the mouse
if (window.matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window) {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let tx = 0, ty = 0;
  const onTilt = (e) => {
    if (e.gamma == null || e.beta == null) return;
    const ang = (screen.orientation && screen.orientation.angle) || 0;
    let lr = e.gamma, fb = e.beta - 45;
    if (ang === 90) { lr = e.beta - 45; fb = -e.gamma; }
    else if (ang === 270 || ang === -90) { lr = -(e.beta - 45); fb = e.gamma; }
    tx = clamp(lr / 25, -1, 1) * (window.innerWidth / 2);
    ty = clamp(fb / 25, -1, 1) * (window.innerHeight / 2);
    xvalue += (tx - xvalue) * 0.12;
    yvalue += (ty - yvalue) * 0.12;
    rotatedegree = (xvalue / (window.innerWidth / 2)) * 20;
    rise();
    requestUpdate(window.innerWidth / 2 + xvalue);
  };
  let tiltOn = false;
  const startTilt = () => {
    if (tiltOn) return;
    tiltOn = true;
    window.addEventListener("deviceorientation", onTilt);
  };
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    window.addEventListener(
      "click",
      () => {
        DeviceOrientationEvent.requestPermission()
          .then((r) => { if (r === "granted") startTilt(); })
          .catch(() => {});
      },
      { once: true }
    );
  } else {
    startTilt();
  }
}
