(function () {
  var R = window.NCCheck;

  var SEARCH = {
    gc: "https://portal.nclbgc.org/public/search",
    electrical: "https://arls-public.ncbeec.org/public/search",
    plumbing: "https://public.nclicensing.org/Public/Search",
    sos: "https://www.sosnc.gov/online_services/search/by_title/search_Business_Registration"
  };

  var state = {
    step: 1,
    result: null,
    preparedAt: null,
    checks: {}
  };

  var form = document.getElementById("job-form");
  var resultsEl = document.getElementById("results");
  var checkEl = document.getElementById("checklist");
  var reportEl = document.getElementById("report");
  var errorBox = document.getElementById("form-errors");

  document.getElementById("print-3").addEventListener("click", printReport);
  document.getElementById("back-results").addEventListener("click", function () { go(2, { focus: true }); });
  document.getElementById("edit-3").addEventListener("click", function () { go(1, { focus: true }); });

  Array.prototype.forEach.call(document.querySelectorAll(".steps button"), function (btn) {
    btn.addEventListener("click", function () {
      var n = Number(btn.getAttribute("data-step"));
      if (n === 1 || state.result) go(n, { focus: true });
    });
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var parsed = readForm();
    if (parsed.errors.length) {
      showErrors(parsed.errors);
      return;
    }
    clearErrors();
    state.result = R.assess(parsed.value);
    state.preparedAt = new Date();
    render();
    go(2, { focus: true });
  });

  function readForm() {
    var data = new FormData(form);
    var errors = [];
    var job = String(data.get("job") || "");
    var cost = R.parseMoney(data.get("cost"));
    var place = String(data.get("place") || "").trim();
    var occupied = data.get("occupied");
    var storm = data.get("storm");

    mark("job", !job);
    mark("cost", cost == null);
    mark("place", !place);
    mark("occupied", occupied !== "yes" && occupied !== "no");
    mark("storm", storm !== "yes" && storm !== "no");

    if (!job) errors.push({ id: "job", text: "Choose the kind of job." });
    if (cost == null) errors.push({ id: "cost", text: "Enter the rough cost, using your best estimate." });
    if (!place) errors.push({ id: "place", text: "Enter the city or county." });
    if (occupied !== "yes" && occupied !== "no") {
      errors.push({ id: "occupied", text: "Say whether this is an existing home you live in." });
    }
    if (storm !== "yes" && storm !== "no") {
      errors.push({ id: "storm", text: "Say whether the contractor came to your door, or this is after a storm." });
    }

    return {
      errors: errors,
      value: {
        job: job,
        cost: cost,
        place: place,
        ownerOccupied: occupied === "yes",
        storm: storm === "yes",
        name: data.get("name"),
        license: data.get("license")
      }
    };
  }

  function mark(name, bad) {
    var field = form.querySelector('[data-field="' + name + '"]');
    if (!field) return;
    field.classList.toggle("has-error", !!bad);
    var msg = field.querySelector(".field-error");
    if (msg) msg.hidden = !bad;
  }

  function showErrors(errors) {
    errorBox.hidden = false;
    errorBox.innerHTML = "<p><strong>Add the missing answers.</strong></p><ul>" +
      errors.map(function (e) {
        return '<li><a href="#' + e.id + '">' + esc(e.text) + "</a></li>";
      }).join("") + "</ul>";
    errorBox.focus();
  }

  function clearErrors() {
    errorBox.hidden = true;
    errorBox.innerHTML = "";
  }

  function go(step, opts) {
    if (step > 1 && !state.result) return;
    state.step = step;
    form.hidden = step !== 1;
    resultsEl.hidden = step !== 2;
    checkEl.hidden = step !== 3;
    Array.prototype.forEach.call(document.querySelectorAll(".steps button"), function (btn) {
      var n = Number(btn.getAttribute("data-step"));
      if (n === step) btn.setAttribute("aria-current", "step");
      else btn.removeAttribute("aria-current");
      btn.disabled = n > 1 && !state.result;
    });
    var heading = document.querySelector('[data-step-heading="' + step + '"]');
    if (opts && opts.focus && heading) heading.focus();
    window.scrollTo(0, 0);
  }

  function render() {
    var r = state.result;
    if (!r) return;
    resultsEl.innerHTML = resultsHtml(r);
    checkEl.querySelector("[data-check-body]").innerHTML = checkHtml(r);
    bindChecks();
    bindCopy();
    buildReport();
  }

  function resultsHtml(r) {
    return (
      '<h2 data-step-heading="2" tabindex="-1">What this job appears to need</h2>' +
      '<p class="hint">This is a reading of public rules for the answers you gave. It is not a license lookup and not a ruling.</p>' +
      '<div class="findings">' + findingsHtml(r) + "</div>" +
      (r.storm ? block("Storm and door-to-door warnings", stormHtml(r)) : "") +
      factsHtml(r) +
      searchesHtml(r) +
      recordHtml(r) +
      lienHtml(r) +
      block("Permits", permitHtml(r)) +
      block("Insurance", insuranceHtml()) +
      block("What to put in the contract", contractHtml()) +
      block("Payments", payHtml(r)) +
      block("Lien waivers", waiverHtml()) +
      block("The 3-day cancel question", cancelHtml(r)) +
      block("Where to complain or get help", helpHtml(r)) +
      '<div class="actions">' +
      '<button type="button" class="secondary" id="edit-2-live">Change answers</button>' +
      '<button type="button" id="to-check-live">Checklist and questions</button>' +
      '<button type="button" id="print-2-live">Print or save as PDF</button>' +
      "</div>"
    );
  }

  function factsHtml(r) {
    return (
      '<div class="section-block" style="border-top:none;margin-top:0;padding-top:0">' +
      "<h3>What you entered</h3><ul>" +
      "<li>Job: " + esc(r.jobLabel) + "</li>" +
      "<li>Rough cost: " + esc(r.costLabel) + "</li>" +
      "<li>Place: " + esc(r.place) + "</li>" +
      "<li>Existing home you live in: " + (r.ownerOccupied ? "Yes" : "No") + "</li>" +
      "<li>Came to the door, or after a storm: " + (r.storm ? "Yes" : "No") + "</li>" +
      (r.name ? "<li>Contractor name: " + esc(r.name) + "</li>" : "<li>Contractor name: not entered</li>") +
      (r.license ? "<li>License number: " + esc(r.license) + "</li>" : "<li>License number: not entered</li>") +
      "</ul></div>"
    );
  }

  function findingsHtml(r) {
    var items = [];
    items.push(priceFinding(r));
    items.push(gcFinding(r));
    if (r.electrical !== "no") items.push(tradeFinding("Electrical license", r.electrical, "electrical"));
    if (r.plumbing !== "no") items.push(tradeFinding("Plumbing or heating license", r.plumbing, "plumbing"));
    items.push(lienFinding(r));
    return items.join("");
  }

  function priceFinding(r) {
    var cents = Math.round(r.cost * 100);
    var text;
    if (cents === 4000000) {
      text = "This is $40,000, which is the line. The rules below use $40,000 or more.";
    } else if (r.atOrOver40k) {
      text = "This is over $40,000. The rules below use $40,000 or more.";
    } else {
      text = "This is under $40,000. The general-contractor license rule and the lien-agent rule start at $40,000.";
    }
    return finding(r.atOrOver40k ? "watch" : "clear", "Price compared with $40,000", esc(r.costLabel) + ". " + text);
  }

  function gcFinding(r) {
    if (r.gc === "needed") {
      return finding("needed", "General contractor license: appears needed",
        "The price is $40,000 or more. Under G.S. 87-1, a person who contracts to build or improve a structure at that price needs a North Carolina general contractor license. A license from another state does not count. There are exceptions for some owners who build on their own land for their own family. That exception is for the owner, not for a contractor you hire.");
    }
    if (r.gc === "only-if-building-work") {
      return finding("watch", "General contractor license: only if this contract also includes building work",
        "A general contractor license does not replace an electrical, plumbing, or heating license. If this contract is only the trade work, check that trade license. If the same contract also includes building work, such as a roof, a room, or siding, that building work appears to need a general contractor license because the price is $40,000 or more.");
    }
    return finding("clear", "General contractor license: not required at this price",
      "Under G.S. 87-1, a general contractor license is required at $40,000 or more. Your figure is under that line. You can still ask for a license. Electrical, plumbing, and heating work still need the right trade license at any price.");
  }

  function tradeFinding(title, level, kind) {
    if (level === "needed") {
      var law = kind === "electrical"
        ? 'Electrical contracting needs a license from the State Board of Examiners of Electrical Contractors. <a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_87/GS_87-43.html" target="_blank" rel="noopener noreferrer">G.S. 87-43</a> has no $40,000 exemption. Narrow exceptions exist, including some work a person does on their own property that is not meant for rent, lease, or sale (<a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_87/GS_87-43.1.html" target="_blank" rel="noopener noreferrer">G.S. 87-43.1</a>). Those exceptions do not apply to an electrician you hire.'
        : "Plumbing, heating, and air-conditioning work done for pay needs a license from the State Board of Examiners of Plumbing, Heating and Fire Sprinkler Contractors. G.S. 87-21 has no $40,000 exemption. That includes installing or replacing a condensing unit, air handler, gas furnace, package unit, boiler, water heater, or heat exchanger. Drain cleaning alone, and some minor part swaps that do not change the energy source, fuel, or the route or size of the vent or pipe, can be outside the license. Fire-sprinkler repairs are not in that exception. If you are not sure the work is minor, call (919) 875-3612.";
      return finding("needed", title + ": appears needed", law);
    }
    if (level === "likely") {
      if (kind === "electrical") {
        return finding("watch", title + ": plan on it for this remodel",
          "A kitchen, bath, or addition usually includes wiring. The person who does that wiring needs an electrical license. There is no $40,000 exemption. A general contractor license does not cover electrical work.");
      }
      return finding("watch", title + ": plan on it for this remodel",
        "A kitchen, bath, or addition usually includes plumbing or heating and air. The person who does that work needs a plumbing or heating license. There is no $40,000 exemption. A general contractor license does not cover it.");
    }
    if (kind === "electrical") {
      return finding("watch", title + ": only if this job includes wiring",
        "If this job adds or changes wiring, that part needs an electrical license even when the whole job is under $40,000.");
    }
    return finding("watch", title + ": only if this job includes plumbing or heating",
      "If this job adds or changes plumbing, heating, or air equipment, that part needs its own license even when the whole job is under $40,000.");
  }

  function lienFinding(r) {
    if (r.lien === "not-needed") {
      return finding("clear", "Lien agent: not required by the $40,000 rule",
        "G.S. 44A-11.1 requires a lien agent when the work costs $40,000 or more, unless an exception fits. Your price is under that line.");
    }
    if (r.lien === "exempt") {
      return finding("clear", "Lien agent: the owner-occupied exception appears to fit",
        "A lien agent is required at $40,000 or more unless the work is on an existing single-family home the owner lives in, or an accessory structure incidental to that home, such as a shed or a detached garage. You said this is an existing home you live in, so a lien agent does not appear to be required. If this is a rental, a new house, or a house you do not live in, go back and answer no.");
    }
    return finding("needed", "Lien agent: appears needed",
      "The price is $40,000 or more, and you said this is not an existing home you live in. The owner must name a lien agent no later than the first contract, unless another exception fits. Choose one from the list kept by the N.C. Department of Insurance. A lien agent is a notice address. Naming one does not stop a lien.");
  }

  function finding(kind, title, body) {
    return '<article class="finding ' + kind + '"><strong>' + esc(title) + "</strong><p>" + body + "</p></article>";
  }

  function searchesHtml(r) {
    var note = "These official search pages do not take a name in the web address. This page does not fill them in. It also does not send what you typed.";
    var copies = "";
    if (r.name) {
      copies += copyRow("copy-name", "Name to paste into the search", r.name, "Copy name");
    } else {
      copies += "<p>You did not enter a contractor name. Copy the name from the contract into the search.</p>";
    }
    if (r.license) {
      copies += copyRow("copy-license", "License number, if the search has a number box", r.license, "Copy number");
    }
    return (
      '<div class="section-block"><h3>Open the official searches</h3><p>' + note + "</p>" +
      copies +
      '<div class="search-actions">' +
      linkBtn(SEARCH.gc, "Search general contractor licenses", "N.C. Licensing Board for General Contractors") +
      linkBtn(SEARCH.electrical, "Search electrical licenses", "State Board of Examiners of Electrical Contractors") +
      linkBtn(SEARCH.plumbing, "Search plumbing and heating licenses", "Plumbing, Heating and Fire Sprinkler Board") +
      linkBtn(SEARCH.sos, "Search the business name", "N.C. Secretary of State") +
      "</div></div>"
    );
  }

  function copyRow(id, label, value, button) {
    return '<div class="copybox"><p>' + esc(label) + ": <code id=\"" + id + "\">" + esc(value) +
      '</code></p><button type="button" class="ghost" data-copy="' + id + '">' + esc(button) + "</button></div>";
  }

  function linkBtn(href, label, small) {
    return '<a class="button" href="' + href + '" target="_blank" rel="noopener noreferrer">' +
      esc(label) + "<small>" + esc(small) + " · opens a new tab</small></a>";
  }

  function recordHtml(r) {
    return block("What to read on the license record",
      "<p>Search by the company name and, if you have it, the license number. Read the record yourself. A business card is not the record.</p>" +
      "<h3>Status</h3>" +
      "<p>Look for the word Active. Do not sign if the license is expired, invalid, suspended, revoked, or archived. Under G.S. 87-10, a general contractor license expires on January 1 and becomes invalid 60 days later if it is not renewed. If the record says the qualifier has left the company, call the board before you sign.</p>" +
      "<h3>Classification</h3>" +
      '<p>Classification is the kind of work the license covers. The <a href="https://www.nclbgc.org/classifications-and-limitations/" target="_blank" rel="noopener noreferrer">Board’s classifications page</a>, under 21 NCAC 12A .0202, describes them this way:</p><ul>' +
      "<li><strong>Building</strong> covers building and demolition work: commercial, industrial, institutional, and all residential. It also covers several specialties, including roofing.</li>" +
      "<li><strong>Residential</strong> covers residential units that must follow the residential building code, plus related site work. It also covers specialties on those homes, including roofing. It is not a license for a commercial building.</li>" +
      "<li><strong>Specialty</strong> is narrower. A specialty roofing license does not by itself cover a full-house addition. It also does not cover work another board licenses, such as electrical work.</li>" +
      "<li><strong>Highway</strong> and <strong>public utilities</strong> are other classifications. They are not a kitchen, bath, or ordinary house remodel.</li>" +
      "</ul>" +
      "<p>For a house, look for Building or Residential, unless the record names the exact trade you are hiring. If you are not sure it fits, call the board at (919) 571-4183.</p>" +
      (r.electrical !== "no" ? electricalClassHtml(r) : "") +
      (r.plumbing === "needed" ? "<p>On a plumbing or heating license, Class I covers all structures. Class II covers plumbing and heating in a single-family detached house. The license should name the trade you are hiring, such as plumbing or heating. Call (919) 875-3612 if the words are unclear.</p>" : "") +
      "<h3>Limitation, and what the dollars mean</h3>" +
      "<p>Limitation is the largest single project the general contractor license allows. G.S. 87-10 sets three levels:</p><ul>" +
      "<li><strong>Limited:</strong> up to $750,000 on one project.</li>" +
      "<li><strong>Intermediate:</strong> up to $1,500,000 on one project.</li>" +
      "<li><strong>Unlimited:</strong> no dollar cap on one project.</li>" +
      "</ul>" +
      "<p>Those caps leave out the cost of the land and ancillary costs to improve the land. Compare the price of the building work with the limit. " + limitFit(r.cost) + " The name on the license should match the name on the contract and the Secretary of State record.</p>"
    );
  }

  function electricalClassHtml(r) {
    var fit = "";
    if (r.job === "electrical") {
      var cents = Math.round(r.cost * 100);
      if (cents <= 6000000) {
        fit = " This electrical job is " + esc(r.costLabel) + ". That is not over $60,000, so a Limited license can cover it if the equipment is not over 600 volts. Intermediate and Unlimited can cover it too.";
      } else if (cents <= 15000000) {
        fit = " This electrical job is " + esc(r.costLabel) + ". That is over $60,000, so a Limited license does not cover it. It fits an Intermediate license (up to $150,000) or an Unlimited license.";
      } else {
        fit = " This electrical job is " + esc(r.costLabel) + ". That is over $150,000. Only an Unlimited electrical license covers it.";
      }
    } else {
      fit = " Compare the price of the electrical work, not the whole remodel, with those caps.";
    }
    return "<h3>Electrical class, and what the dollars mean</h3>" +
      '<p>The electrical board’s <a href="https://www.ncbeec.org/licensing/" target="_blank" rel="noopener noreferrer">licensing page</a> and <a href="http://ncrules.state.nc.us/ncac/title%2021%20-%20occupational%20licensing%20boards%20and%20commissions/chapter%2018%20-%20electrical%20contractors/subchapter%20b/21%20ncac%2018b%20.0303.html" target="_blank" rel="noopener noreferrer">21 NCAC 18B .0303</a>, checked November 2026, say:</p><ul>' +
      "<li><strong>Limited:</strong> one project not over $60,000, and the equipment or installation is rated at not more than 600 volts.</li>" +
      "<li><strong>Intermediate:</strong> one project over $60,000 and not over $150,000.</li>" +
      "<li><strong>Unlimited:</strong> any project value.</li>" +
      "</ul>" +
      '<p><a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_87/GS_87-43.3.html" target="_blank" rel="noopener noreferrer">G.S. 87-43.3</a> lets the Board set those caps as high as $100,000 and $200,000, and as high as 1,000 volts for a Limited license. The Board’s licensing page still shows $60,000, $150,000, and 600 volts, so use those.' + fit + " Call (919) 733-9042 if the record is unclear.</p>";
  }

  function limitFit(cost) {
    var money = esc(R.formatMoney(cost));
    if (cost <= 750000) {
      return "Your price is " + money + ". That fits a limited license, and it also fits intermediate and unlimited.";
    }
    if (cost <= 1500000) {
      return "Your price is " + money + ". That is over the $750,000 limited license. It fits an intermediate license (up to $1,500,000) or an unlimited license.";
    }
    return "Your price is " + money + ". That is over $1,500,000. Only an unlimited license covers it.";
  }

  function lienHtml(r) {
    return block("Lien agent, in plain words",
      "<p>A lien is a legal claim that can be filed against your house for an unpaid construction bill. A subcontractor or a supplier can sometimes file one even if you already paid the contractor.</p>" +
      "<p>A lien agent is a title company you name so those people have an official place to send notices. You pick one from the Department of Insurance list. Naming a lien agent does not cancel a lien, and it is not insurance.</p>" +
      "<p>" + (r.lien === "needed"
        ? "For this job, the lien-agent rule appears to apply. Name the agent before you contract, and ask the permit office what they need on the permit."
        : r.lien === "exempt"
          ? "For this job, the owner-occupied exception appears to apply, so you do not appear to need a lien agent."
          : "For this price, the lien-agent rule does not apply.") + "</p>" +
      '<p><a href="https://www.ncdoi.gov/insurance-industry/form-and-rate-filings/property-and-casualty-pc/title-lien-agents" target="_blank" rel="noopener noreferrer">N.C. Department of Insurance lien-agent list</a>. The Department points people to <a href="https://www.liensnc.com/" target="_blank" rel="noopener noreferrer">LiensNC</a> to file. LiensNC is the filing system. It is not a .gov site. A manufactured-home clause in G.S. 44A-11.1 still mentions $30,000. Do not use that figure for a normal home-improvement job.</p>'
    );
  }

  function permitHtml(r) {
    return "<p>Most of these jobs need a building permit from the city or county. A permit is permission to do the work and have it inspected. It is not a license.</p>" +
      "<p>Ask the contractor to pull the permit in the company name, and ask to see it before work starts. Call the building inspections office for <strong>" + esc(r.place) + "</strong> and ask whether this job needs a permit, and whether they have one on file.</p>" +
      '<p>For a permit on work costing $40,000 or more, <a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_87/GS_87-14.html" target="_blank" rel="noopener noreferrer">G.S. 87-14</a> says the applicant must show that the person doing or superintending the work is a licensed general contractor or is exempt, and must show proof of workers’ compensation insurance as Chapter 97 requires. This page does not state how many employees trigger that insurance. The licensing board says the contractor should pull permits before work starts and post them on the job.</p>' +
      "<p>Be careful if a contractor tells you to pull the permit in your own name so they can skip a license. The Attorney General says that request can be a sign the contractor is not licensed. The Homeowners Recovery Fund generally is not available if you took out the permit yourself.</p>" +
      "<p>For building-code questions, the licensing board lists <span class=\"phone\">800-634-7854</span>. That is the N.C. Office of State Fire Marshal toll-free number on its codes page.</p>";
  }

  function insuranceHtml() {
    return "<p>Ask for a current certificate of insurance for general liability and for workers’ compensation. Ask the insurer to send it, or call the insurer using the phone number on the certificate. Write down the insurer and the policy number.</p>" +
      "<p>You can ask to be named as a certificate holder, so you hear if the policy is cancelled or changed. That is a practical request. It is not a statute this page can quote as a legal duty.</p>";
  }

  function contractHtml() {
    return '<p>Get the whole deal in writing before you pay. The licensing board’s storm notice says a licensed general contractor must put the license number on the contract. Do not rely on a spoken promise. The Board’s <a href="https://www.nclbgc.org/remodeling-home-improvement-contracts/" target="_blank" rel="noopener noreferrer">remodeling page</a> says the contract should include:</p><ul>' +
      "<li>Company name, address, phone, and the full name and license number of the contractor and the salesperson.</li>" +
      "<li>The work and the materials, including color, quantity, size, model, brand, and cost where those matter.</li>" +
      "<li>The total price.</li>" +
      "<li>A payment schedule that follows finished work, including a retention. A retention is a part of the price you hold back until the job is finished.</li>" +
      "<li>The start date and the finish date, and a way to hold a payment if work slows for no clear reason.</li>" +
      "<li>Who pulls the permits, before work starts.</li>" +
      "<li>Proof of liability insurance and workers’ compensation.</li>" +
      "<li>The warranty: what is covered, who stands behind it, and how long it lasts.</li>" +
      "<li>Who cleans up and hauls away debris.</li>" +
      "<li>Any right to cancel, the time allowed, and any fee if you cancel after work has started.</li>" +
      "</ul>";
  }

  function payHtml(r) {
    return "<p>No North Carolina statute checked for this page sets a maximum deposit for home repairs. Do not treat any percentage as a legal cap.</p>" +
      "<p>The licensing board says the down payment should be minimal. Be wary of a large down payment that is supposedly to buy materials. Pay as finished parts of the job are done. Do not pay for work that is not done yet. Do not pay cash. Do not make the last payment until the job is finished, you are satisfied, and liens have been released.</p>" +
      '<p>Do not pay for extra work unless you approved that change in writing first. The <a href="https://ncdoj.gov/protecting-consumers/home-repair-and-products/home-improvement/" target="_blank" rel="noopener noreferrer">Attorney General’s home-improvement page</a> says that if a small contractor needs a lot of money up front for supplies, that can be a sign of money trouble. One official suggestion is to buy the supplies yourself and pay for labor when the work is finished.</p>' +
      (r.storm ? "<p>After a storm, the Attorney General says to be very wary of deposits for tree removal and cleanup. Pay when the work is done and you are satisfied. Get at least three written estimates.</p>" : "<p>Get at least three written estimates when you can. Compare materials and quality, not only the bottom line.</p>");
  }

  function waiverHtml() {
    return '<p>Under <a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_44A/GS_44A-8.html" target="_blank" rel="noopener noreferrer">G.S. 44A-8</a>, a person who does work or supplies materials under a contract with the owner can file a claim of lien on the property. Subcontractors can also have lien rights on money owed down the chain (<a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_44A/GS_44A-18.html" target="_blank" rel="noopener noreferrer">G.S. 44A-18</a>).</p>' +
      "<p>Before each payment, ask for a written lien waiver from the contractor and from the subcontractors and suppliers you know about. Before the last payment, ask the contractor to confirm in writing that they have been paid, and check that liens have been released. This page does not give you a waiver form. If the paperwork is messy, talk with a North Carolina lawyer.</p>";
  }

  function cancelHtml(r) {
    var lead = r.storm
      ? "You said the contractor came to your door or this is after a storm. Read this carefully. This page will not tell you yes or no for your contract."
      : "You said this is not a door-to-door visit and not a storm hire. Still read any cancellation words in the contract. This page will not tell you yes or no.";
    return "<p>" + lead + "</p>" +
      "<p>The Attorney General says a signed contract is generally binding. In some cases, North Carolina law or federal law gives about three business days to cancel. The time is short. It usually starts the day you sign.</p>" +
      "<p>G.S. 25A-39 lets a buyer cancel a “home-solicitation sale” until midnight of the third business day after signing an agreement that meets G.S. 25A-40 or the FTC Cooling-Off Rule. G.S. 25A-38 defines that sale as a consumer credit sale that was solicited in person at the buyer’s home, where the buyer agreed there. It does not cover every cash sale at the door. It also leaves out, among other things, a prior similar deal with the same seller, a preexisting revolving charge account, and talks you finished at the seller’s fixed shop.</p>" +
      "<p>Cancel in writing, to the seller at the address in the contract. If you mail it, G.S. 25A-39 says notice is given when it is properly addressed, postage is paid, and it is deposited in the U.S. mail. Keep a copy. A trackable method is safer.</p>" +
      "<p>There is an emergency exception. Under G.S. 25A-39, you may not cancel if you ask, in a separate writing, for the goods or services without delay because of an emergency, and the other conditions in that statute are met. The federal rule has its own emergency exception: some emergency work you asked for, described in a separate dated and signed statement in your handwriting that waives the three-day right. Do not sign a waiver you do not understand. Call 1-877-5-NO-SCAM or a lawyer before you waive anything.</p>" +
      "<p>16 CFR Part 429, which G.S. 25A-39 names, covers many in-person sales of consumer goods or services agreed to away from the seller’s place of business. The dollar lines in that rule are $25 or more at your home, and $130 or more at some other temporary places. It does not cover every repair. Exceptions include talks you finished at the seller’s regular shop, a sale made only by mail or phone with no other contact first, and the emergency waiver above. Saturday counts as a business day under that rule. Sunday and federal holidays do not.</p>" +
      "<p>On roofers, the Attorney General says that in some instances you can cancel within three days, and that canceling a drive-by roofer after three days may bring large fees.</p>" +
      "<p>If you think a right applies and you want to cancel, give written notice to the address in the contract before midnight of the third business day, and keep a copy. If you are not sure, call the Attorney General before those days run out.</p>" +
      '<p><a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_25A/GS_25A-38.html" target="_blank" rel="noopener noreferrer">G.S. 25A-38</a> · ' +
      '<a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_25A/GS_25A-39.html" target="_blank" rel="noopener noreferrer">G.S. 25A-39</a> · ' +
      '<a href="https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_25A/GS_25A-40.html" target="_blank" rel="noopener noreferrer">G.S. 25A-40</a> · ' +
      '<a href="https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-429" target="_blank" rel="noopener noreferrer">16 CFR Part 429</a> · ' +
      '<a href="https://ncdoj.gov/protecting-consumers/purchases-and-contracts/right-to-cancel/" target="_blank" rel="noopener noreferrer">Attorney General: right to cancel</a></p>';
  }

  function stormHtml(r) {
    return "<p>Slow down, even if the roof is open. These points are from the licensing board’s storm notice and the Attorney General’s storm and roofer pages.</p><ul>" +
      "<li>Be wary of someone who knocks, leaves a flyer, or just arrived from another state. After hail, some roofers go street to street and say you need a new roof.</li>" +
      "<li>Be wary of a price that is good only today, and of a price that looks unusually high or low. Get at least three written estimates.</li>" +
      "<li>Do not pay a large deposit or the full price up front. Do not pay in cash. For tree removal and cleanup, the Attorney General says to be very wary of deposits and to pay when the work is done and you are satisfied.</li>" +
      "<li>There is no such thing as a free roof. Be wary if they say insurance will pay for a new roof if you just sign, or that they will deal with your insurer for you. An exclusive contract can stop you from hiring someone else.</li>" +
      "<li>The Attorney General says these roofers often fail to mention the deductible you would still pay out of pocket. Call your insurer before work begins.</li>" +
      "<li>Ask for local references and proof of insurance. A license from another state does not count here. The license number should be on the contract.</li>" +
      "<li>Do not let work start before a required permit is pulled.</li>" +
      "<li>The name on the truck, the contract, and the license should match.</li>" +
      (r.atOrOver40k ? "" : "<li>This price is under $40,000, so a general contractor license is not required. The licensing board still says hiring a North Carolina licensed contractor can offer more protection.</li>") +
      "<li>If you suspect price gouging, look at the Attorney General’s price-gouging page for which counties are covered right now. Do not rely on an old list. Call 1-877-5-NO-SCAM. If you suspect a scam, the licensing board says to contact local law enforcement.</li>" +
      "</ul>" +
      '<p><a href="https://www.nclbgc.org/2025/06/03/after-the-storm-comes-the-scam-protect-yourself/" target="_blank" rel="noopener noreferrer">Licensing board: after the storm</a><br>' +
      '<a href="https://ncdoj.gov/consumer-alert-watch-out-for-storm-repair-scams/" target="_blank" rel="noopener noreferrer">Attorney General: storm repair scams</a><br>' +
      '<a href="https://ncdoj.gov/protecting-consumers/home-repair-and-products/roofers/" target="_blank" rel="noopener noreferrer">Attorney General: roofers</a></p>';
  }

  function helpHtml(r) {
    return "<p>The licensing boards discipline licenses. They cannot order a repair or a refund. For money back, you generally have to go to court. The Homeowners Recovery Fund is a last resort after other avenues, including an unpaid judgment in many cases, and a full recovery is not guaranteed.</p><ul class=\"help-list\">" +
      "<li><a href=\"https://www.nclbgc.org/complaints/\" target=\"_blank\" rel=\"noopener noreferrer\">General contractor complaints</a>, N.C. Licensing Board for General Contractors, <span class=\"phone\">(919) 571-4183</span>. A complaint can cover a licensed contractor, or an unlicensed contractor when the contract is $40,000 or more. File at the <a href=\"https://portal.nclbgc.org/NCLBGCNewComplaint/New\" target=\"_blank\" rel=\"noopener noreferrer\">complaint portal</a>.</li>" +
      "<li><a href=\"https://www.ncbeec.org/complaints/\" target=\"_blank\" rel=\"noopener noreferrer\">Electrical complaints</a>, <span class=\"phone\">(919) 733-9042</span>. File at the <a href=\"https://arls-public.ncbeec.org/Complaint/New\" target=\"_blank\" rel=\"noopener noreferrer\">electrical complaint form</a>.</li>" +
      "<li><a href=\"https://nclicensing.org/complaint-info/\" target=\"_blank\" rel=\"noopener noreferrer\">Plumbing, heating, and fire sprinkler complaints</a>, <span class=\"phone\">(919) 875-3612</span>. File at the <a href=\"https://public.nclicensing.org/Complaint/New\" target=\"_blank\" rel=\"noopener noreferrer\">plumbing and heating complaint form</a>.</li>" +
      "<li><a href=\"https://ncdoj.gov/file-a-complaint/consumer-complaint/\" target=\"_blank\" rel=\"noopener noreferrer\">N.C. Attorney General, consumer complaint</a>. In North Carolina: <span class=\"phone\">1-877-5-NO-SCAM</span> (<span class=\"phone\">1-877-566-7226</span>). Outside North Carolina: <span class=\"phone\">(919) 716-6000</span>. En español: <span class=\"phone\">(919) 716-0058</span>. The office cannot be your private lawyer, and it cannot sue only to get your money back.</li>" +
      "<li><a href=\"https://ncdoj.gov/file-a-complaint/price-gouging/\" target=\"_blank\" rel=\"noopener noreferrer\">Price gouging</a>. Check that page for which places are covered now.</li>" +
      "<li><a href=\"https://www.nclbgc.org/homeowners-recovery-fund/\" target=\"_blank\" rel=\"noopener noreferrer\">Homeowners Recovery Fund</a>, <span class=\"phone\">(919) 420-7991</span>. This is a last resort for some losses on a single-family home caused by a dishonest or incompetent general contractor. You generally need an unpaid court judgment, or you must use up other remedies, including bankruptcy remedies when those apply. A full recovery is not guaranteed. It is not a substitute for checking the license before you sign.</li>" +
      "<li>Building inspections for " + esc(r.place) + ". Ask whether this job needs a permit and in whose name it will be issued. This page does not have a city phone book. Building-code line listed by the licensing board: <span class=\"phone\">800-634-7854</span> (<a href=\"https://www.ncosfm.gov/codes\" target=\"_blank\" rel=\"noopener noreferrer\">Office of State Fire Marshal, codes</a>).</li>" +
      "<li>Local law enforcement, if you think you are being scammed.</li>" +
      "<li><a href=\"https://www.bbb.org\" target=\"_blank\" rel=\"noopener noreferrer\">Better Business Bureau</a>, <span class=\"phone\">703-276-0100</span>, as listed on the licensing board’s remodeling page. Complaint history there is not a North Carolina license record.</li>" +
      "<li><a href=\"https://www.ncdoi.gov/insurance-industry/form-and-rate-filings/property-and-casualty-pc/title-lien-agents\" target=\"_blank\" rel=\"noopener noreferrer\">N.C. Department of Insurance, lien-agent list</a>. The toll-free number printed on that page is <span class=\"phone\">855-408-1212</span>.</li>" +
      "</ul>";
  }

  function block(title, html) {
    return '<section class="section-block"><h2>' + esc(title) + "</h2>" + html + "</section>";
  }

  function questions() {
    return [
      "What is your exact legal business name and North Carolina license number, and may I watch you show the official license search?",
      "Who pulls the building permit, and may I confirm that with my city or county inspections office before work starts?",
      "May I have a current certificate of insurance for general liability and workers’ compensation, and may I call the issuer to verify it? Will you list me as a certificate holder?",
      "Will you put the full scope, materials, total price, start and finish dates, and a payment schedule tied to finished work in a written contract, including your license number?",
      "How much is due up front, and what work will already be finished before later payments? Will you agree to hold back a retention until the job is complete?",
      "Will you give written lien waivers from yourself and from the subcontractors and suppliers as you are paid, and confirm everyone has been paid before my final payment?",
      "If you came to my home to sell this work, do I have a three-day right to cancel, and will you give me the written notice the law requires?",
      "May I have three recent local references for similar jobs, and the warranty terms in writing?",
      "Who will be on the job each day, and who is responsible if a subcontractor does not finish or does not get paid?"
    ];
  }

  function checklistItems(r) {
    var items = [
      ["license-number", "I have the license number from the contractor, not only from a truck or a card."],
      ["status", "I opened the official search, and the status says active."],
      ["class", "The classification fits this job."],
      ["limit", "The dollar limitation covers this price."],
      ["name-match", "The name on the license matches the name on the contract."],
      ["sos", "I looked up the business name with the N.C. Secretary of State."],
      ["contract", "The contract is in writing and lists the work, the price, the dates, and the license number."],
      ["permit", "I know who will pull the permit."],
      ["insurance", "I asked for a certificate of insurance I can verify."],
      ["pay", "I am not paying the full price before the work is done."],
      ["waiver", "Lien waivers are part of the plan."],
      ["cancel", "I read any cancellation language. I am not assuming a 3-day right."],
      ["refs", "I asked for at least three written references for similar work."]
    ];
    if (r.storm) {
      items.push(
        ["storm-cash", "I did not agree to pay in cash or to pay the full price up front."],
        ["storm-rush", "I am getting other written estimates before I sign."],
        ["storm-ins", "I called my insurance company before I authorized repair work."]
      );
    }
    return items;
  }

  function checkHtml(r) {
    var checks = checklistItems(r).map(function (item) {
      return '<li><label><input type="checkbox" data-check="' + item[0] + '"' +
        (state.checks[item[0]] ? " checked" : "") + "> <span>" + esc(item[1]) + "</span></label></li>";
    }).join("");
    var qs = questions().map(function (q, i) {
      var id = "q" + (i + 1);
      return '<li><label><input type="checkbox" data-check="' + id + '"' +
        (state.checks[id] ? " checked" : "") + '> <span><span class="q-num">' + (i + 1) +
        ".</span> " + esc(q) + "</span></label></li>";
    }).join("");
    return (
      "<h3>Your checklist</h3><p>Check these only after you have done them. They stay on this phone. They are not sent anywhere.</p>" +
      '<ul class="check-list">' + checks + "</ul>" +
      "<h3>Nine questions to ask before you sign</h3><p>Check a question after you have asked it and written down the answer.</p>" +
      '<ol class="check-list">' + qs + "</ol>" +
      (r.storm
        ? '<p>If this is a storm or pressure sale, you can also say: “I am going to check your license and get other written estimates before I sign. I will not pay in cash or in full up front.”</p>' +
          '<ul class="check-list"><li><label><input type="checkbox" data-check="storm-line"' +
          (state.checks["storm-line"] ? " checked" : "") +
          "> <span>I said that, or I am ready to say it, before I sign.</span></label></li></ul>"
        : "")
    );
  }

  function bindChecks() {
    Array.prototype.forEach.call(checkEl.querySelectorAll("[data-check]"), function (box) {
      box.addEventListener("change", function () {
        state.checks[box.getAttribute("data-check")] = box.checked;
        buildReport();
      });
    });
  }

  function bindCopy() {
    var edit = document.getElementById("edit-2-live");
    var next = document.getElementById("to-check-live");
    var printBtn = document.getElementById("print-2-live");
    if (edit) edit.addEventListener("click", function () { go(1, { focus: true }); });
    if (next) next.addEventListener("click", function () { go(3, { focus: true }); });
    if (printBtn) printBtn.addEventListener("click", printReport);
    Array.prototype.forEach.call(document.querySelectorAll("[data-copy]"), function (btn) {
      btn.addEventListener("click", function () {
        var node = document.getElementById(btn.getAttribute("data-copy"));
        copyText(node ? node.textContent : "", btn);
      });
    });
  }

  function copyText(text, btn) {
    var done = function () {
      var old = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(function () { btn.textContent = old; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-999px";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* leave the text visible */ }
    document.body.removeChild(area);
  }

  function printReport() {
    if (!state.result) return;
    state.printedAt = new Date();
    buildReport();
    window.print();
  }

  function buildReport() {
    var r = state.result;
    if (!r) { reportEl.innerHTML = ""; return; }
    var when = stamp(state.preparedAt);
    var printed = state.printedAt ? stamp(state.printedAt) : when;
    reportEl.innerHTML =
      '<p class="mark">NC-CHECK</p>' +
      "<h1>NC Contractor Check</h1>" +
      "<p>Prepared " + esc(when) + ". Printed " + esc(printed) + ".</p>" +
      "<p>Nothing you typed was sent anywhere. This sheet is general information, not legal advice.</p>" +
      "<p>Free and independent. Not legal advice.</p>" +
      factsHtml(r) +
      '<h2>Results</h2><div class="findings">' + findingsHtml(r) + "</div>" +
      (r.storm ? block("Storm and door-to-door warnings", stormHtml(r)) : "") +
      searchesHtml(r) +
      recordHtml(r) +
      lienHtml(r) +
      block("Permits", permitHtml(r)) +
      block("Insurance", insuranceHtml()) +
      block("What to put in the contract", contractHtml()) +
      block("Payments", payHtml(r)) +
      block("Lien waivers", waiverHtml()) +
      block("The 3-day cancel question", cancelHtml(r)) +
      block("Where to complain or get help", helpHtml(r)) +
      "<h2>Checklist</h2>" + checkHtml(r) +
      document.getElementById("sources").outerHTML +
      document.getElementById("limits").outerHTML;
    Array.prototype.forEach.call(reportEl.querySelectorAll("[data-check]"), function (box) {
      box.disabled = true;
    });
  }

  function stamp(date) {
    var formatted = date.toLocaleString("en-US", {
      timeZone: "America/New_York",
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
    return formatted + " ET";
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  go(1);
})();
