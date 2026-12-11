/* The notes library. Notes live in localStorage under one key, so every page sees the same list. */
(function () {
  "use strict";
  var NL = window.NL, KEY = "notely-notes-v2", ACTIVE = "notely-active-v2", PROG = "notely-progress";
  function all() { var l = NL.store.get(KEY, []); return Array.isArray(l) ? l : []; }
  function save(l) { return NL.store.set(KEY, l); }
  function uid() { return "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  NL.notes = {
    list: all,
    get: function (id) { return all().filter(function (n) { return n.id === id; })[0] || null; },
    add: function (n) {
      var note = { id: uid(), title: n.title || "Untitled notes", text: n.text || "", from: n.from || "", updated: Date.now() };
      var l = all(); l.unshift(note); save(l); return note;
    },
    update: function (id, patch) {
      var l = all(), n = l.filter(function (x) { return x.id === id; })[0];
      if (!n) return null;
      Object.keys(patch).forEach(function (k) { n[k] = patch[k]; }); n.updated = Date.now(); save(l); return n;
    },
    remove: function (id) { save(all().filter(function (n) { return n.id !== id; })); },
    active: function () { return NL.store.get(ACTIVE, null); },
    setActive: function (id) { NL.store.set(ACTIVE, id); },
    findFrom: function (from) { return all().filter(function (n) { return n.from === from; })[0] || null; },
    clearAll: function () { NL.store.del(KEY); NL.store.del(ACTIVE); NL.store.del(PROG); },
    progress: function () { return NL.store.get(PROG, {}); },
    saveProgress: function (p) { NL.store.set(PROG, p); }
  };
  /* Carry over the single note from the earlier one-page version of Notely, once. */
  if (!all().length) {
    var old = NL.store.get("notely-text", null);
    if (typeof old === "string" && old.trim().length > 40) { var n = NL.notes.add({ title: "My notes", text: old }); NL.notes.setActive(n.id); }
  }
})();
