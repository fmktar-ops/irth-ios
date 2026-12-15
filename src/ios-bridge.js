// IRTH iOS bridge: runs only inside the iPhone app (Capacitor). It is injected into the iOS copy of
// index.html by scripts/prepare-www.mjs. The website and the Android app never load this file.
(function () {
  "use strict";
  var C = window.Capacitor;
  if (!C || typeof C.isNativePlatform !== "function" || !C.isNativePlatform()) return;
  document.documentElement.classList.add("irth-ios");

  var BASE = "https://fmktar-ops.github.io/UAE-Protocol/";
  var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  var lang = function () { try { return appLang === "en" ? (typeof appZh !== "undefined" && appZh ? "zh" : "en") : "ar"; } catch (e) { return "ar"; } };
  var T = function (ar, en, zh) { var l = lang(); return l === "ar" ? ar : l === "zh" ? (zh || en) : en; };

  // 1) Films and PDF guides stay on the website, so the app stays small. Relative links become absolute.
  var REMOTE = /\.(mp4|pdf)(\?|#|$)/i;
  function fixEl(el) {
    if (!el || el.nodeType !== 1) return;
    ["src", "href"].forEach(function (a) {
      var v = el.getAttribute(a);
      if (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) && !/^\/\//.test(v) && REMOTE.test(v)) el.setAttribute(a, BASE + v.replace(/^\.?\//, ""));
    });
  }
  function sweep(root) {
    if (!root || !root.querySelectorAll) return;
    fixEl(root);
    root.querySelectorAll("video,source,audio,a[href]").forEach(fixEl);
  }
  sweep(document.body);
  try {
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === "attributes") fixEl(m.target);
        else m.addedNodes.forEach(sweep);
      });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "href"] });
  } catch (e) {}

  // 2) Notifications through iOS. The app already asks for reminders of national days; here the same
  //    button uses the iPhone's own notifications, and reminders arrive even when the app is closed.
  var LN = C.Plugins && C.Plugins.LocalNotifications;
  if (!LN) return;
  var perm = "default";
  function mapPerm(r) { var d = r && (r.display || r.receive); return d === "granted" ? "granted" : d === "denied" ? "denied" : "default"; }
  function syncPerm() { return LN.checkPermissions().then(function (r) { perm = mapPerm(r); return perm; }).catch(function () { return perm; }); }
  var nextId = 20000;
  function NativeNotification(title, opt) {
    LN.schedule({ notifications: [{ id: nextId++, title: String(title || "إرث"), body: String((opt && opt.body) || ""), schedule: { at: new Date(Date.now() + 1500) } }] }).catch(function () {});
  }
  Object.defineProperty(NativeNotification, "permission", { get: function () { return perm; } });
  NativeNotification.requestPermission = function () {
    return LN.requestPermissions().then(function (r) {
      perm = mapPerm(r);
      if (perm === "granted") { LS("notif-enabled", "true"); setTimeout(scheduleAll, 300); }
      return perm;
    }).catch(function () { return perm; });
  };
  try { window.Notification = NativeNotification; } catch (e) {}

  // Day number in local time, the same formula the app uses for «phrase of the day».
  function dayNum(d) { return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
  function cut(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trim() + "…" : s; }
  function at(base, addDays, hour) { var d = new Date(base); d.setDate(d.getDate() + addDays); d.setHours(hour, 0, 0, 0); return d; }

  function dailyText(d) {
    var n = dayNum(d);
    try {
      if (n % 2 === 0 && typeof allItemsFlat === "function") {
        var items = allItemsFlat(), p = items[n % items.length];
        return lang() === "ar"
          ? { title: "عبارة اليوم", body: "«" + p.s + "»، والرد: «" + p.r + "»" }
          : { title: T("", "Phrase of the Day", "今日短语"), body: (p.se || p.s) + " (" + p.s + "). " + T("", "Reply: ", "回答：") + (p.re || p.r) };
      }
      if (typeof mbzQuotes !== "undefined" && mbzQuotes.length) {
        var q = mbzQuotes[n % mbzQuotes.length];
        return lang() === "ar"
          ? { title: "مقولة اليوم", body: cut(q.body, 160) }
          : { title: T("", "Quote of the Day", "今日名言"), body: cut(q.en || q.body, 160) };
      }
    } catch (e) {}
    return null;
  }

  function nationalTexts(now) {
    var out = [];
    try {
      if (typeof nationalDays === "undefined") return out;
      nationalDays.forEach(function (e, i) {
        if (!e.month || !e.day) return;
        var y = now.getFullYear(), day = new Date(y, e.month - 1, e.day, 8, 0, 0, 0);
        if (day < at(now, 0, 0)) day = new Date(y + 1, e.month - 1, e.day, 8, 0, 0, 0);
        var name = lang() === "ar" ? e.name : (e.nameEn || e.name);
        var week = new Date(day); week.setDate(week.getDate() - 7); week.setHours(9, 0, 0, 0);
        if (week > now) out.push({ id: 31000 + i * 2, at: week, title: "إرث", body: T(name + " بعد أسبوع", name + " is in one week", name + "还有一周") });
        if (day > now) out.push({ id: 31001 + i * 2, at: day, title: "إرث", body: T("اليوم: " + name, "Today: " + name, "今天：" + name) });
      });
    } catch (e) {}
    return out.filter(function (x) { return x.at - now < 60 * 86400000; });
  }

  var scheduling = false;
  function scheduleAll() {
    if (scheduling) return;
    scheduling = true;
    syncPerm().then(function (p) {
      return LN.getPending().then(function (r) {
        var mine = (r.notifications || []).filter(function (n) { return n.id >= 30000 && n.id < 32000; }).map(function (n) { return { id: n.id }; });
        return mine.length ? LN.cancel({ notifications: mine }) : null;
      }).catch(function () {}).then(function () {
        if (p !== "granted" || LS("notif-enabled") !== "true") return;
        var now = new Date(), list = [];
        for (var k = 0; k < 30; k++) {
          var d = at(now, k, 9);
          if (d <= now) continue;
          var t = dailyText(d);
          if (t) list.push({ id: 30000 + k, title: t.title, body: t.body, schedule: { at: d } });
        }
        nationalTexts(now).forEach(function (x) { list.push({ id: x.id, title: x.title, body: x.body, schedule: { at: x.at } }); });
        if (list.length) return LN.schedule({ notifications: list.slice(0, 60) });
      });
    }).catch(function () {}).then(function () { scheduling = false; });
  }

  // A short, friendly question on the second visit, asked once. Saying no keeps everything as it is.
  function offer() {
    if (LS("ios-notif-offered") || LS("notif-enabled") === "true" || perm !== "default") return;
    var visits = parseInt(LS("ios-visits") || "0", 10);
    if (visits < 2) return;
    LS("ios-notif-offered", "1");
    var box = document.createElement("div");
    box.className = "irth-ios-offer";
    box.setAttribute("role", "dialog");
    box.dir = lang() === "ar" ? "rtl" : "ltr";
    box.innerHTML = "<p class=\"irth-ios-offer-t\"></p><p class=\"irth-ios-offer-s\"></p><div class=\"irth-ios-offer-b\"><button type=\"button\" data-yes></button><button type=\"button\" data-no></button></div>";
    box.querySelector(".irth-ios-offer-t").textContent = T("يوصلك جديد إرث كل صباح؟", "Get something new from IRTH every morning?", "每天早上收到 IRTH 的新内容？");
    box.querySelector(".irth-ios-offer-s").textContent = T("عبارة أو مقولة اليوم، وتذكير بالمناسبات الوطنية. تقدر توقفه من إعدادات الآيفون.", "A phrase or quote of the day, and reminders of national days. You can turn it off in iPhone Settings.", "每日短语或名言，以及国家节日提醒。可在 iPhone 设置中关闭。");
    box.querySelector("[data-yes]").textContent = T("نعم", "Yes", "好的");
    box.querySelector("[data-no]").textContent = T("لاحقًا", "Not now", "以后再说");
    box.querySelector("[data-yes]").addEventListener("click", function () { box.remove(); NativeNotification.requestPermission(); });
    box.querySelector("[data-no]").addEventListener("click", function () { box.remove(); });
    document.body.appendChild(box);
  }

  var st = document.createElement("style");
  st.textContent = ".irth-ios-offer{position:fixed;left:16px;right:16px;bottom:calc(92px + env(safe-area-inset-bottom));z-index:9999;background:#0F3D3E;color:#F4EEE1;border-radius:18px;padding:16px 18px 14px;box-shadow:0 10px 30px rgba(0,0,0,.25);font-size:14px;line-height:1.6}"
    + ".irth-ios-offer-t{margin:0 0 4px;font-weight:700;font-size:16px}.irth-ios-offer-s{margin:0 0 12px;opacity:.85}"
    + ".irth-ios-offer-b{display:flex;gap:10px}.irth-ios-offer-b button{flex:1;border:0;border-radius:12px;padding:10px;font:inherit;font-weight:700}"
    + ".irth-ios-offer-b [data-yes]{background:#DFA74F;color:#0F3D3E}.irth-ios-offer-b [data-no]{background:rgba(255,255,255,.12);color:#F4EEE1}";
  document.head.appendChild(st);

  // No pinch or double-tap zoom inside the app
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); }, { passive: false });
  try { document.documentElement.style.touchAction = "manipulation"; } catch (e) {}
  LS("ios-visits", String(parseInt(LS("ios-visits") || "0", 10) + 1));
  syncPerm().then(function () { scheduleAll(); setTimeout(offer, 25000); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) scheduleAll(); });
})();
