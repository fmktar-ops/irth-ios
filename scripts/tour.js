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
  // Drur plan (IRTH_TOUR_PLAN=drur): 4 clips for ads.
  // 1: heritage list, glide to the Drur card, open it. 2: the Drur page scrolled slowly.
  // 3: the four "hundreds" opened one after another. 4: the seasons card.
  const offsetIn = el => { const c = content(); return el.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop; };
  const clampTop = y => { const c = content(); return Math.max(0, Math.min(y, c.scrollHeight - c.clientHeight)); };
  async function runDrur() {
    await wait(9000); clean(); go("heritage", null); await wait(2500);
    let n = 1; await marker(n);
    go("heritage", null); content().scrollTop = 0; await wait(1800);
    // Keep the screen moving: a static screen may record no frames and shorten the clip.
    const card = document.querySelector('[data-open-heritage="drur"]');
    await glide(clampTop(420), 2600); await wait(400);
    if (card) { await glide(clampTop(offsetIn(card) - content().clientHeight * 0.35), 2000); await wait(700); card.click(); }
    else { console.log("TOUR fail no drur card"); go("heritage", "drur"); }
    await wait(1200); await glide(clampTop(260), 3000); await glide(0, 1800); await wait(500);
    await marker(++n);
    go("heritage", "drur"); content().scrollTop = 0; await wait(1800);
    let c = content(), total = c.scrollHeight - c.clientHeight;
    await glide(total, Math.min(14000, Math.max(6000, total / 0.3))); await wait(1000); await glide(0, 2500); await wait(1000);
    await marker(++n);
    go("heritage", "drur"); content().scrollTop = 0; await wait(1500);
    const hs = [...content().querySelectorAll("details.heritage-card")];
    hs.forEach(d => d.open = false); await wait(300);
    if (hs[0]) { await glide(clampTop(offsetIn(hs[0]) - 90), 1600); await wait(800); }
    for (const d of hs) {
      await glide(clampTop(offsetIn(d) - 90), 900); await wait(500);
      d.querySelector("summary").click(); await wait(1800);
      const end = clampTop(offsetIn(d) + d.offsetHeight - content().clientHeight + 40);
      if (end > content().scrollTop + 20) { await glide(end, Math.min(5000, Math.max(2200, (end - content().scrollTop) / 0.3))); await wait(800); }
      await glide(clampTop(offsetIn(d) - 90), 900);
      d.querySelector("summary").click(); await wait(900);
    }
    await wait(600);
    await marker(++n);
    go("heritage", "drur"); content().scrollTop = 0; await wait(1200);
    const sc = [...content().querySelectorAll(".heritage-card")].find(e => /مواسم وأنواء/.test(e.textContent));
    if (sc) { await glide(clampTop(offsetIn(sc) - 90), 2200); await wait(2500);
      const end = clampTop(offsetIn(sc) + sc.offsetHeight - content().clientHeight + 40);
      if (end > content().scrollTop + 20) await glide(end, Math.min(8000, Math.max(3000, (end - content().scrollTop) / 0.25)));
      await wait(2000); }
    else console.log("TOUR fail no seasons card");
    await marker(++n);
    console.log("TOUR finished"); window.__tourDone = true;
    const g = document.createElement("div"); g.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#00ff00"; document.body.appendChild(g);
  }
  async function run() {
    if (window.IRTH_TOUR_PLAN === "occasions") return runOccasions();
    if (window.IRTH_TOUR_PLAN === "drur") return runDrur();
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
