# NC Contractor Check

A free, static page for a North Carolina homeowner who wants to check a contractor before signing. It runs in the browser. Nothing you type is sent anywhere. There is no account, no analytics, and no build step.

The page is general information, not legal advice. Rules were checked in November 2026 against the official pages listed in the Sources section of `index.html`.

## Use it

Open `index.html` in a browser. That works offline.

On GitHub Pages, the site can live at the site root or in a project subpath such as `https://example.github.io/nc-contractor-check/`. Styles and scripts use relative paths (`styles.css`, `rules.js`, `app.js`). There is no leading-slash asset path. No server code is required.

To preview on your own computer:

```bash
python3 -m http.server 43123
```

Then open `http://127.0.0.1:43123/`.

## What it does

You enter the job type, a rough cost, the city or county, whether you live in the existing home, and whether the contractor came to the door or the job is after a storm. A contractor name and license number are optional.

The page then tells you, from those answers:

- Whether a general contractor license appears needed at $40,000 or more (G.S. 87-1).
- Whether an electrical license or a plumbing/heating license appears needed. Those trades have no $40,000 exemption.
- Whether a lien agent appears needed (G.S. 44A-11.1). The owner-occupied exception is applied when you say you live in the existing home.
- What to read on a license record: status, classification, and the dollar limitation in G.S. 87-10.
- What to ask about permits, insurance, the contract, payments, and lien waivers.
- Why a 3-day cancellation right is not a yes-or-no answer.
- Storm warnings, when you say the visit was at the door or after a storm.
- Where to complain.

Official license searches open in a new tab. Those search pages do not accept a name in the web address, so the page shows the name and license number for you to copy. It does not add them to the link.

**Print or save as PDF** uses the browser print dialog and a print stylesheet. The sheet includes the date and time, your answers, the results, the checklist, the nine questions, the official links, and the limits.

## Files

- `index.html` — the page
- `styles.css` — layout, including print
- `rules.js` — the $40,000 tests
- `app.js` — the form, the wording, and print

## License

MIT. See [LICENSE](LICENSE).
