(function () {
  "use strict";
  var NL = window.NL, $ = NL.$, form = $("#fb");
  function bad(id, input, on) { $(id).classList.toggle("bad", on); if (on) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid"); }
  ["#mail", "#msg"].forEach(function (s) { $(s).addEventListener("input", function () { bad(s === "#mail" ? "#g-email" : "#g-msg", this, false); }); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var mail = $("#mail"), msg = $("#msg"), first = null;
    var okMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim()), okMsg = msg.value.trim().length >= 10;
    bad("#g-email", mail, !okMail); bad("#g-msg", msg, !okMsg);
    if (!okMail) first = mail; else if (!okMsg) first = msg;
    if (first) { first.focus(); return; }
    var l = NL.store.get("notely-feedback", []); l.push({ name: $("#name").value.trim(), email: mail.value.trim(), message: msg.value.trim(), at: Date.now() }); NL.store.set("notely-feedback", l);
    var ok = $("#fb-ok"); ok.textContent = "Thank you. Your message is saved in this browser."; ok.hidden = false; form.reset();
  });
})();
