/* NC Contractor Check — decision rules.
   Figures and tests below follow N.C. statutes and board pages checked November 2026.
   G.S. 87-1: general contractor at $40,000 or more.
   G.S. 87-43 and G.S. 87-21: electrical, and plumbing/heating, with no $40,000 exemption.
   G.S. 44A-11.1: lien agent at $40,000 or more, with the owner-occupied exception.
   G.S. 87-10: limited $750,000, intermediate $1,500,000, unlimited. */
(function (root) {
  var THRESHOLD = 40000;

  var JOBS = {
    roof: "Roof",
    siding: "Siding",
    windows: "Windows",
    kitchen: "Kitchen",
    bath: "Bath",
    addition: "Addition",
    electrical: "Electrical",
    "plumbing-hvac": "Plumbing or HVAC",
    other: "Other"
  };

  var BUILDING = {
    roof: true,
    siding: true,
    windows: true,
    kitchen: true,
    bath: true,
    addition: true,
    other: true
  };

  var TRADES_COMMON = { kitchen: true, bath: true, addition: true };

  function parseMoney(raw) {
    if (typeof raw === "number") {
      if (!isFinite(raw) || raw <= 0) return null;
      return roundCents(raw);
    }
    var text = String(raw == null ? "" : raw).trim();
    if (!text) return null;
    var cleaned = text.replace(/[$,\s]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
    var value = Number(cleaned);
    if (!isFinite(value) || value <= 0) return null;
    return roundCents(value);
  }

  function roundCents(value) {
    return Math.round(value * 100) / 100;
  }

  function atOrOver(cost) {
    return Math.round(cost * 100) >= Math.round(THRESHOLD * 100);
  }

  function formatMoney(cost) {
    var hasCents = Math.round(cost * 100) % 100 !== 0;
    return cost.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: hasCents ? 2 : 0
    });
  }

  function assess(input) {
    var job = input.job;
    if (!JOBS[job]) {
      throw new Error("Unknown job");
    }
    var cost = input.cost;
    var over = atOrOver(cost);
    var building = !!BUILDING[job];
    var electricalJob = job === "electrical";
    var plumbingJob = job === "plumbing-hvac";

    var gc = "not-needed";
    if (building && over) gc = "needed";
    if ((electricalJob || plumbingJob) && over) gc = "only-if-building-work";

    var electrical = "no";
    var plumbing = "no";
    if (electricalJob) electrical = "needed";
    else if (TRADES_COMMON[job]) electrical = "likely";
    else if (building) electrical = "if-included";

    if (plumbingJob) plumbing = "needed";
    else if (TRADES_COMMON[job]) plumbing = "likely";
    else if (building || electricalJob) plumbing = "if-included";

    var lien = "not-needed";
    if (over && input.ownerOccupied) lien = "exempt";
    else if (over) lien = "needed";

    return {
      job: job,
      jobLabel: JOBS[job],
      cost: cost,
      costLabel: formatMoney(cost),
      atOrOver40k: over,
      place: String(input.place || "").trim(),
      ownerOccupied: !!input.ownerOccupied,
      storm: !!input.storm,
      name: String(input.name || "").trim(),
      license: String(input.license || "").trim(),
      gc: gc,
      electrical: electrical,
      plumbing: plumbing,
      lien: lien
    };
  }

  root.NCCheck = {
    THRESHOLD: THRESHOLD,
    JOBS: JOBS,
    parseMoney: parseMoney,
    formatMoney: formatMoney,
    atOrOver: atOrOver,
    assess: assess
  };
})(typeof window !== "undefined" ? window : globalThis);
