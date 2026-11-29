"use strict";
// The toy model: a school-trip permission list. Six boxes; each can be switched off. Press Play and watch six forms
// move through, row by row. Everything here is a model of what the eight real pipelines do with real data.
(function () {
  const e = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const FORMS = [
    { id: "S01", name: "Ana Ruiz", signed: "yes", trip: "4 Dec 2026" },
    { id: "S02", name: "Ben Okafor", signed: "no", trip: "4 Dec 2026" },
    { id: "S03", name: "Cara Lin", signed: "yes", trip: "4 Dec 2026" },
    { id: "S03", name: "Kara Lin", signed: "yes", trip: "4 Dec 2026" },
    { id: "S04", name: "Dev Shah", signed: "yes", trip: "4 Dec 2027" },
    { id: "S05", name: "Eli Moss", signed: "yes", trip: "4 Dec 2026" },
  ];
  const BOXES = [
    { key: "collect", name: "Collect", word: "Input", fixed: true,
      does: "Read every form and give each one a row. Count them, so you can prove later how many came in.",
      real: "Every pipeline starts here: Atlas reads four lists, LedgerGuard four exports, Regional one file per venue." },
    { key: "check", name: "Check the rules", word: "Rule (check) - blocking",
      does: "Two blocking rules: the form must be signed, and it must be for this trip's date. A form that fails is sent back.",
      off: "Unsigned and wrong-date forms go straight through.",
      real: "Atlas's rulebook, Regional's totals check, SafeSite's return checks, OpenBadge's validation." },
    { key: "hold", name: "Hold for a person", word: "Hold",
      does: "Two forms share student id S03 but spell the name differently. The computer does not guess - it holds the second one, and the teacher decides it is the same student.",
      off: "Both S03 forms stay - one student is counted twice and takes two seats.",
      real: "MasterRecord holds when sources disagree; ReconcileHub holds near-matches for a reviewer." },
    { key: "approve", name: "Sign-off", word: "Approval",
      does: "The principal looks at the checked list and signs it. Nothing goes to the driver without a name on it.",
      off: "The list goes out with nobody having looked at it.",
      real: "Atlas's directory editor, Regional's program director, OpsPilot's approval for every publishing step." },
    { key: "publish", name: "Give it to the driver - all at once", word: "Publish",
      does: "The driver gets the whole list in one go. If anything goes wrong while sending, the driver keeps the old list instead.",
      off: "Sending stops halfway - the driver gets only the first two names and thinks that is everyone.",
      real: "OpenBadge checks the file after upload before switching the pointer; Atlas moves all twelve PDFs in one step." },
    { key: "keep", name: "Keep the old list", word: "Version and rollback",
      does: "Today's list is saved as version 2 and last week's version 1 is kept, so a mistake can be undone.",
      off: "Last week's list is thrown away - if today's is wrong, there is nothing to go back to.",
      real: "Regional keeps v1 beside v2; LedgerGuard archives yesterday; Atlas and OpenBadge roll back to a verified version." },
  ];

  window.renderToy = function (el) {
    const on = Object.fromEntries(BOXES.map(b => [b.key, true]));
    let step = -1, timer = null, rows = [];

    function reset() {
      rows = FORMS.map((f, i) => ({ ...f, n: i + 1, status: "", cls: "" }));
      step = -1;
    }
    function apply(i) {
      const b = BOXES[i];
      if (b.key === "collect") rows.forEach(r => { r.status = "read"; r.cls = "" });
      if (b.key === "check" && on.check) rows.forEach(r => {
        if (r.signed !== "yes") Object.assign(r, { status: "sent back: not signed", cls: "bad", out: true });
        else if (!r.trip.endsWith("2026")) Object.assign(r, { status: "sent back: wrong trip date", cls: "bad", out: true });
        else Object.assign(r, { status: "passed the rules", cls: "ok" });
      });
      if (b.key === "check" && !on.check) rows.forEach(r => Object.assign(r, { status: "not checked", cls: "warn" }));
      if (b.key === "hold") {
        const dup = rows.find((r, j) => !r.out && rows.findIndex(x => x.id === r.id && !x.out) !== j);
        if (dup && on.hold) Object.assign(dup, { status: "held - teacher: same student as row 3", cls: "hold", out: true });
        if (dup && !on.hold) Object.assign(dup, { status: "duplicate not noticed", cls: "warn" });
      }
      if (b.key === "approve") rows.filter(r => !r.out).forEach(r => { r.status += on.approve ? " - signed off" : " - nobody looked"; if (!on.approve) r.cls = "warn" });
      if (b.key === "publish") {
        const going = rows.filter(r => !r.out);
        going.forEach((r, j) => { if (!on.publish && j >= 2) Object.assign(r, { status: "lost: sending stopped halfway", cls: "bad", lost: true }) });
      }
    }
    function result() {
      const bus = rows.filter(r => !r.out && !r.lost);
      const issues = [];
      if (bus.some(r => r.signed !== "yes")) issues.push("A student with no signed permission is on the bus.");
      if (bus.some(r => !r.trip.endsWith("2026"))) issues.push("A form for the wrong trip was accepted.");
      if (bus.filter(r => r.id === "S03").length > 1) issues.push("Student S03 is on the list twice.");
      if (rows.some(r => r.lost)) issues.push("The driver has half a list and does not know it.");
      if (!on.approve) issues.push("No one signed off - nobody is accountable for the list.");
      if (!on.keep) issues.push("Last week's list was thrown away, so none of this can be undone.");
      return `<div class="toy-result ${issues.length ? "bad" : "good"}"><b>The driver's list:</b> ${bus.map(r => e(r.name)).join(", ") || "nobody"}
        ${issues.length ? `<ul>${issues.map(x => `<li>${e(x)}</li>`).join("")}</ul><p>Switch the boxes back on and play again to see the safe version.</p>`
          : `<p>Correct: ${bus.length} students, each with a signed form for this trip, counted once, signed off, delivered whole, with
            last week's list kept. Ben's and Dev's forms went back to their parents to fix; that is the rules doing their job.</p>`}</div>`;
    }
    function draw() {
      const b = BOXES[step];
      el.innerHTML = `
        <div class="toy-boxes">${BOXES.map((x, i) => `<div class="toy-box ${i === step ? "now" : i < step ? "done" : ""} ${on[x.key] ? "" : "off"}">
          <span class="fl-n">${i + 1}</span><b>${e(x.name)}</b><span class="toy-word">${e(x.word)}</span>
          ${x.fixed ? "" : `<label class="toy-switch"><input type="checkbox" data-k="${x.key}" ${on[x.key] ? "checked" : ""}> ${on[x.key] ? "on" : "off"}</label>`}</div>`).join(`<span class="fl-arrow">→</span>`)}</div>
        <div class="toy-ctrl"><button class="fl-btn" data-play>${timer ? "&#10073;&#10073; Pause" : step >= BOXES.length - 1 ? "&#9654; Play again" : "&#9654; Play"}</button>
          <button class="fl-btn ghost" data-step ${step >= BOXES.length - 1 ? "disabled" : ""}>One step</button>
          <span class="fl-m">Untick a box to remove it, then play. Watch the table change.</span></div>
        ${b ? `<div class="toy-explain"><span class="fl-eyebrow">Box ${step + 1}: ${e(b.name)}</span>
          <p>${e(on[b.key] || b.fixed ? b.does : "This box is switched off. " + b.off)}</p>
          <p class="fl-m"><b>In the real pipelines:</b> ${e(b.real)}</p></div>` : `<div class="toy-explain"><p>Six permission forms have arrived for a school trip. Press <b>Play</b> to send them through the six boxes.</p></div>`}
        <div class="scroll"><table class="toy-table"><tr><th>#</th><th>student id</th><th>name</th><th>signed?</th><th>trip date</th><th>what happened</th></tr>
          ${rows.map(r => `<tr class="${r.cls}"><td>${r.n}</td><td>${e(r.id)}</td><td>${e(r.name)}</td><td>${e(r.signed)}</td><td>${e(r.trip)}</td><td>${e(r.status)}</td></tr>`).join("")}</table></div>
        ${step >= BOXES.length - 1 ? result() : ""}`;
      el.querySelectorAll("[data-k]").forEach(c => c.onchange = () => { on[c.dataset.k] = c.checked; stopTimer(); reset(); draw() });
      el.querySelector("[data-play]").onclick = () => {
        if (timer) { stopTimer(); return draw() }
        if (step >= BOXES.length - 1) reset();
        timer = setInterval(next, 2600); next();
      };
      el.querySelector("[data-step]").onclick = () => { stopTimer(); next() };
    }
    function stopTimer() { clearInterval(timer); timer = null }
    function next() {
      if (step >= BOXES.length - 1) { stopTimer(); return draw() }
      step += 1; apply(step);
      if (step >= BOXES.length - 1) stopTimer();
      draw();
    }
    reset(); draw();
  };
})();
