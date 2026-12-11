/* Shared code for every page: header, footer, storage helpers, photos and the toast. */
(function () {
  "use strict";
  var NL = (window.NL = {});
  NL.$ = function (s, r) { return (r || document).querySelector(s); };
  NL.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  NL.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  /* localStorage can be blocked (private mode, embedded previews), so every call is guarded. */
  NL.store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  NL.img = function (key, cls) {
    var ph = (window.PHOTOS || {})[key] || { alt: "" };
    return '<img src="assets/img/' + key + '.jpg" alt="' + NL.esc(ph.alt) + '" loading="lazy"' + (cls ? ' class="' + cls + '"' : "") + ">";
  };
  /* If a photo file is missing the image hides and the tinted box behind it stays. */
  document.addEventListener("error", function (e) {
    var t = e.target; if (t && t.tagName === "IMG" && t.parentElement) t.parentElement.classList.add("noimg");
  }, true);
  window.addEventListener("load", function () {
    NL.$$("img").forEach(function (i) { if (i.complete && i.naturalWidth === 0 && i.parentElement) i.parentElement.classList.add("noimg"); });
  });

  var tt;
  NL.toast = function (msg) {
    var t = NL.$(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("on"); }, 2400);
  };
  NL.plural = function (n, one, many) { return n + " " + (n === 1 ? one : many || one + "s"); };

  /* ---------- header and footer ---------- */
  var LINKS = [["workspace.html", "Workspace", "workspace"], ["sets.html", "Study sets", "sets"], ["how.html", "How it works", "how"], ["pricing.html", "Pricing", "pricing"], ["about.html", "About", "about"]];
  var LOGO = '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0d4a47"/><rect x="7" y="7.5" width="18" height="3" rx="1.5" fill="#fff" opacity=".92"/><rect x="5.5" y="13" width="21" height="7" rx="1.5" fill="#ffc531"/><rect x="7.5" y="15" width="14" height="3" rx="1.5" fill="#0d4a47"/><rect x="7" y="23" width="11" height="3" rx="1.5" fill="#fff" opacity=".92"/></svg>';
  var page = document.body.getAttribute("data-page");

  var h = NL.$("#site-header");
  if (h) {
    h.innerHTML = '<a class="skip" href="#main">Skip to content</a><header class="site-head"><div class="wrap head-in">' +
      '<a class="logo" href="index.html" aria-label="Notely home">' + LOGO + "<span>Notely</span></a>" +
      '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>' +
      '<nav id="nav" class="nav" aria-label="Main">' +
      LINKS.map(function (l) { return '<a href="' + l[0] + '"' + (page === l[2] ? ' aria-current="page"' : "") + ">" + l[1] + "</a>"; }).join("") +
      '<a class="btn sm" href="workspace.html?new=1">New note</a></nav></div></header>';
    var mb = NL.$(".menu-btn", h), nav = NL.$("#nav", h);
    mb.addEventListener("click", function () { var o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { nav.classList.remove("open"); mb.setAttribute("aria-expanded", "false"); mb.focus(); } });
  }
  var f = NL.$("#site-footer");
  if (f) {
    f.innerHTML = '<footer class="site-foot"><div class="wrap"><div class="foot-in">' +
      '<div><a class="logo" href="index.html">' + LOGO + "<span>Notely</span></a><p>Paste your class notes and get a summary, flashcards and a quiz. Your notes stay in your browser.</p></div>" +
      '<div><h2>Use Notely</h2><ul><li><a href="workspace.html">Workspace</a></li><li><a href="sets.html">Study sets</a></li><li><a href="how.html">How it works</a></li></ul></div>' +
      '<div><h2>About</h2><ul><li><a href="pricing.html">Pricing</a></li><li><a href="about.html">About Notely</a></li><li><a href="about.html#feedback">Send feedback</a></li></ul></div>' +
      '</div><p class="foot-note">Notely is a portfolio project by Sumayya Hareem. It is not a real service: there are no accounts and no payments. Photos are from <a href="https://www.pexels.com">Pexels</a>.</p></div></footer>';
  }
  var m = NL.$("main"); if (m && !m.id) m.id = "main";
})();
