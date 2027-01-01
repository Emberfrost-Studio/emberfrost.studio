// The home page: the class screen, the header tabs, the burning logo and the embers.
const $ = s => document.querySelector(s), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const camp = $(".camp"), zoom = $(".zoom"), idle = $("#idle"), act = $("#act"), lore = $(".lore"), title = $(".title");
const LOOP = { warrior: 8.7333, cultist: 9, wizard: 10.2, paladin: 10.6 };          // where each film's idle loop begins
const STAND = { warrior: 16.8, cultist: 35, wizard: 64, paladin: 82.5 };            // before anyone steps up, % of the picture
const small = innerWidth <= 860 ? "_s" : "";                                        // phones get the 1280-pixel films
const film = () => idle.getAttribute("src") || (idle.src = `assets/menu/idle${small}.mp4`);   // the campfire film loads only when scrolled near
new IntersectionObserver(([e]) => { if (e.isIntersecting) film(); }, { rootMargin: "50% 0px" }).observe(camp);
let now = null;

const say = id => { const c = CLASSES[id]; title.style.setProperty("--c", c ? `var(--${id})` : ""); title.innerHTML = c ? `<b>${c.name}</b><span>${c.summary}</span>` : "<b>Choose your class</b>"; };
for (const id of Object.keys(CLASSES)) {
  const make = (home, inner, css) => { const b = document.createElement("button"); b.type = "button"; b.dataset.id = id; b.textContent = inner; b.style.cssText = `--c:var(--${id});${css}`; b.onclick = () => pick(now === id && home === ".pick" ? null : id); $(home).append(b); return b; };
  const f = make(".feet", CLASSES[id].name, `left:${STAND[id]}%`);
  f.onmouseenter = f.onfocus = () => say(id); f.onmouseleave = f.onblur = () => say(null);
  make(".pick", CLASSES[id].name, "").setAttribute("aria-pressed", "false");
}

function aim() {                                                                     // move in on the picked class, leaving the other side to the text
  if (!now) return zoom.style.transform = "";
  const phone = innerWidth <= 860, s = phone ? 1.6 : 1.34, cam = $(".cam").clientWidth, seen = $(".stage").clientWidth, tall = $(".cam").clientHeight, h = $(".stage").clientHeight, x = CLASSES[now].x / 100;
  const off = (cam - seen) / 2, at = phone ? .5 : x < .5 ? .29 : .71, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const tx = clamp(off + seen * at - cam * s * x, off + seen - cam * s, off), up = (tall - h) / 2, ty = clamp(up + h * .52 - tall * s * .585, up + h - tall * s, up);
  zoom.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
}

function pick(id) {
  now = id;
  camp.classList.toggle("picked", !!id);
  document.querySelectorAll(".pick button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.id === id)));
  aim();
  lore.hidden = true;
  if (!id) { say(null); act.classList.remove("on"); idle.classList.add("on"); act.pause(); if (!still) idle.play(); return; }
  const c = CLASSES[id];
  act.classList.remove("on"); idle.classList.add("on");
  act.src = `assets/menu/act_${id}${small}.mp4`;
  act.onloadeddata = () => { if (now !== id) return; if (still) { act.currentTime = LOOP[id] + .3; act.onseeked = () => act.classList.add("on"); } else { act.classList.add("on"); act.play(); } };
  act.onended = () => { act.currentTime = LOOP[id]; act.play(); };
  lore.style.setProperty("--c", `var(--${id})`);
  lore.className = "win lore " + (c.x < 50 ? "r" : "l");
  lore.querySelector("h2").textContent = c.name;
  lore.querySelector(".lore__sum").textContent = c.summary;
  lore.querySelector(".lore__text").innerHTML = c.lore.map(p => `<p>${p}</p>`).join("");
  lore.querySelector(".lore__text").scrollTop = 0;
  lore.querySelector(".good").innerHTML = c.strengths.map(t => `<li>${t}</li>`).join("");
  void lore.offsetWidth; lore.hidden = false;
}
addEventListener("resize", aim);
camp.addEventListener("keydown", e => { if (e.key === "Escape") pick(null); });
say(null);
new IntersectionObserver(([e]) => { if (e.isIntersecting) film(); const v = now ? act : idle; e.isIntersecting && !still ? v.play().catch(() => {}) : v.pause(); }).observe(camp);     // no film runs out of sight

// header tabs: the last section reached stays selected; a clicked tab stays until the visitor scrolls on their own
const tabs = [...document.querySelectorAll(".menu a[data-to]")], mark = t => tabs.forEach(x => x.classList.toggle("on", x === t));
let held = false;
const follow = () => {
  if (held) return;
  const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  mark(end ? tabs.at(-1) : tabs.findLast(t => document.getElementById(t.dataset.to).getBoundingClientRect().top <= innerHeight * .45) || tabs[0]);
};
["wheel", "touchmove", "keydown", "pointerdown"].forEach(e => addEventListener(e, () => { held = false; }, { passive: true }));
tabs.forEach(t => t.addEventListener("click", () => { held = true; mark(t); }));
addEventListener("scroll", follow, { passive: true }); addEventListener("resize", follow);
const from = tabs.find(t => location.hash === "#" + t.dataset.to);                   // arrived from another page's tab
if (from) { held = true; mark(from); } else follow();

// the trailer starts at half volume (YouTube's player script calls this once it has loaded)
function onYouTubeIframeAPIReady() { new YT.Player("yt", { events: { onReady: e => { e.target.setVolume(50); } } }); }

// logo: burns once, then stays
const logo = $(".hero__logo video");
if (still) logo.addEventListener("loadeddata", () => { logo.pause(); logo.currentTime = 7.9; });
else logo.play().catch(e => { if (e.name === "NotAllowedError") logo.poster = "assets/menu/logo.jpg"; });   // phones that save power refuse to play it

// embers, as in the menu
const cv = $(".embers"), g = cv.getContext("2d"); let P = [], seen = true;
const size = () => { cv.width = cv.clientWidth; cv.height = cv.clientHeight; P = Array.from({ length: Math.round(cv.width / 26) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: .6 + Math.random() * 1.5, v: 8 + Math.random() * 22, w: Math.random() * 6.3, a: .25 + Math.random() * .65 })); };
size(); addEventListener("resize", size); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(cv);
let last = 0;
const draw = t => {
  const d = Math.min(.05, (t - last) / 1000); last = t;
  if (seen) {
    g.clearRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = "lighter";
    for (const p of P) {
      p.y -= p.v * d; p.x += Math.sin(t / 1400 + p.w) * 9 * d; if (p.y < -6) { p.y = cv.height + 6; p.x = Math.random() * cv.width; }
      const a = p.a * (.65 + .35 * Math.sin(t / 260 + p.w * 5));
      g.fillStyle = `rgba(255,120,30,${a * .16})`; g.beginPath(); g.arc(p.x, p.y, p.r * 4, 0, 7); g.fill();
      g.fillStyle = `rgba(255,190,100,${a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    }
  }
  if (!still) requestAnimationFrame(draw);
};
requestAnimationFrame(draw);
