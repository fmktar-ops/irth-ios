/* IRTH screen tour: CI recording builds only (prepare-www.mjs adds it when IRTH_TOUR=1). Never in the App Store build.
   Visits every screen, scrolls it slowly, and shows a 0.5 s magenta frame between screens so the video can be cut. */
(function () {
  try {
    localStorage.setItem("ios-notif-offered", "1");   // no notification offer during the recording
    if (localStorage.getItem("onboarding-seen") !== "true" || localStorage.getItem("app-lang") !== "ar") {
      localStorage.setItem("onboarding-seen", "true"); localStorage.setItem("app-lang", "ar");
      location.reload(); return;
    }
  } catch (e) {}
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const content = () => document.getElementById("content");
  const clean = () => { const o = document.getElementById("eventVideoOverlay"); if (o) o.remove(); };
  // Marker between screens: top half magenta; bottom half 6 black/white bars = the screen number in binary
  // (left bar = 32). Held 1.2 s, so the video can be cut and named even if one marker is lost.
  async function marker(n) {
    const m = document.createElement("div");
    m.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;direction:ltr";
    let bars = "";
    for (let i = 5; i >= 0; i--) bars += '<div style="flex:1;background:' + ((n >> i) & 1 ? "#fff" : "#000") + '"></div>';
    m.innerHTML = '<div style="flex:1;background:#ff00ff"></div><div style="flex:1;display:flex">' + bars + "</div>";
    document.body.appendChild(m);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await wait(1200); m.remove(); await wait(200);
  }
  async function scrollThrough(maxMs) {
    const c = content(); if (!c) return wait(1500);
    c.scrollTop = 0; await wait(1400);
    const total = c.scrollHeight - c.clientHeight;
    if (total < 40) return wait(1600);
    const speed = 0.42;                     // pixels per millisecond
    const dur = Math.min(maxMs, Math.max(3500, total / speed));
    const t0 = performance.now();
    await new Promise(res => { (function step(now) {
      const k = Math.min(1, (now - t0) / dur); const e = k < .5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2) / 2;
      c.scrollTop = e * total; if (k < 1) requestAnimationFrame(step); else res();
    })(t0); });
    await wait(900);
  }
  function go(tab, section, cat) {
    clean(); currentTab = tab; heritageSection = section === undefined ? null : section; catDetail = cat || null; render();
  }
  // Occasions plan (IRTH_TOUR_PLAN=occasions): 3 clips for ads.
  // 1: the occasions list scrolled slowly. 2 and 3: from the list, scroll to an occasion, open it, scroll its page.
  async function glide(to, ms) {
    const c = content(); if (!c) return; const from = c.scrollTop, t0 = performance.now();
    await new Promise(res => { (function step(now) { const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2) / 2;
      c.scrollTop = from + (to - from) * e; if (k < 1) requestAnimationFrame(step); else res(); })(t0); });
  }
  async function openOccasion(name) {
    go("categories"); content().scrollTop = 0; await wait(1800);
    const card = [...document.querySelectorAll("[data-open-cat]")].find(e => e.dataset.openCat === name);
    if (!card) { console.log("TOUR fail no card " + name); return; }
    const c = content(), top = card.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop;
    const target = Math.max(0, Math.min(top - c.clientHeight * 0.35, c.scrollHeight - c.clientHeight));
    if (target > 20) await glide(target, 1600);
    await wait(900); card.click(); await wait(2200);
    const c2 = content(); const total = c2.scrollHeight - c2.clientHeight;
    if (total > 40) await glide(total, Math.min(12000, Math.max(4000, total / 0.35)));
    await wait(1200);
  }
  async function runOccasions() {
    await wait(9000); clean(); go("categories"); await wait(2500);
    let n = 1; await marker(n);
    content().scrollTop = 0; await wait(1500);
    const c = content(), total = c.scrollHeight - c.clientHeight;
    await glide(total, Math.min(12000, Math.max(5000, total / 0.25))); await wait(1000); await glide(0, 2500); await wait(1000);
    await marker(++n);
    await openOccasion("مناسبة العيد"); await marker(++n);
    await openOccasion("الأعراس والخطوبة"); await marker(++n);
    console.log("TOUR finished"); window.__tourDone = true;
    const g = document.createElement("div"); g.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#00ff00"; document.body.appendChild(g);
  }
  async function run() {
    if (window.IRTH_TOUR_PLAN === "occasions") return runOccasions();
    await wait(3500); clean();
    const steps = [];
    steps.push(["home", () => go("home")]);
    steps.push(["categories", () => go("categories")]);
    steps.push(["category_detail", () => { go("categories"); const b = document.querySelector("[data-open-cat]"); if (b) b.click(); else go("categories", null, Object.keys(protocolData)[0]); }]);
    steps.push(["tourist", () => go("tourist")]);
    steps.push(["heritage", () => go("heritage", null)]);
    const keys = [...heritageMenu, ...nationalIdentityMenu, ...zayedLegacyMenu, ...activitiesMenu].map(o => o.key);
    keys.forEach(k => steps.push([k, () => go("heritage", k)]));
    steps.push(["favorites", () => go("favorites")]);
    let n = 1;
    await marker(n);
    for (const [name, open] of steps) {
      try { open(); } catch (e) { console.log("TOUR fail " + name + " " + e.message); }
      await scrollThrough(14000);
      console.log("TOUR done " + name);
      await marker(++n);
    }
    // Saif: open the assistant and ask two of its suggested questions.
    try {
      go("home"); await wait(1200);
      const fab = document.querySelector(".ai-fab"); if (fab) fab.click(); await wait(1800);
      for (let i = 0; i < 2; i++) {
        const chip = document.querySelectorAll("[data-chat-suggest], .chat-chip")[i === 0 ? 0 : 0];
        if (chip) chip.click(); await wait(4500);
      }
      await scrollThrough(6000);
    } catch (e) { console.log("TOUR fail saif " + e.message); }
    console.log("TOUR done saif");
    await marker(++n);
    console.log("TOUR finished");
    window.__tourDone = true;
    // Green screen = the recording can stop (the workflow watches for it).
    const g = document.createElement("div"); g.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#00ff00"; document.body.appendChild(g);
  }
  if (document.readyState === "complete") run(); else window.addEventListener("load", run);
})();
