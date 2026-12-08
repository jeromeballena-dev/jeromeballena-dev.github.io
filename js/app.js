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
window.addEventListener("resize", () => { setScale(); update(window.innerWidth / 2 + xvalue); });

const parallax_el = document.querySelectorAll(".parallax");

let xvalue = 0,
  yvalue = 0;

let rotatedegree = 0;

function update(cursorPosition){
    parallax_el.forEach((el) => {
    let speedx = el.dataset.speedx;
    let speedy = el.dataset.speedy;
    let speedz = el.dataset.speedz;
    let rotatespeed=el.dataset.rotation;
   
    let isInLeft =
      parseFloat(getComputedStyle(el).left) < window.innerWidth / 2 ? 1 : -1;

    let zvalue =
      (cursorPosition - parseFloat(getComputedStyle(el).left)) * isInLeft * 0.1;

    el.style.transform = `translateX(calc(-50% + ${xvalue * speedx}px)) 
    translateY(calc(-50% + ${yvalue * speedy}px)) 
    perspective(2300px) translateZ(${zvalue * speedz}px) 
    rotateY(${rotatedegree*rotatespeed}deg) `;
  });
};

update(0);

window.addEventListener("mousemove", (e) => {
  xvalue = e.clientX - window.innerWidth / 2;
  yvalue = e.clientY - window.innerHeight / 2;
   rotatedegree = (xvalue / (window.innerWidth / 2)) * 20;

   update(e.clientX);

});



// gsap library for animation 

let tl = gsap.timeline();

tl.set(".parallax", { opacity: 0, scale: 1.2 })
  .to(".parallax", {
    opacity: 1,
    scale: 1,
    duration: 1.5,
    ease: "power2.out",
    stagger: {
      amount: 2,
      from: "random",
    },
  })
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
    update(window.innerWidth / 2 + xvalue);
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
