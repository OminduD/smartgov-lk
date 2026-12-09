# CivicReady browser extension

Grammarly-style help on online government forms, in English, සිංහල and தமிழ். It's a Chrome Manifest V3 extension that also loads in Microsoft Edge. There is no build step: the files in this folder are the extension.

## What it does

- It stays quiet until you click **Help me fill this page** in the toolbar popup, or until you tick **Always help on this site** for that site.
- It reads the form's **labels** only: the page title, the h1–h3 headings, and up to 40 visible fields. For each field it reads the label, type, whether it's required, and up to 12 options. It sends these to the CivicReady server (`POST /api/assist/form`), which returns plain-language guidance for each field.
- A small CivicReady dot appears at the right edge of each field that has guidance. Point at or focus the field to see a card with the label in your language, **what to write**, a made-up **example**, a **caution**, and an **Ask CivicReady** link that opens the web app's assistant.
- **On-device format checks** (NIC, phone, date, postal code, email, full name) run inside the page while you type. A problem shows a red underline and a fix hint. These checks never make a network call.
- One server call per page structure: the service worker caches the answer in `chrome.storage.session`, keyed by host, path, language and a hash of the field labels.

### Privacy

- The extension **never sends what you type**. Field values are read only inside the page, only for the format checks, and are never stored or sent.
- It doesn't fill in or submit anything. You stay in control.
- CivicReady is **not an official government service**.

## Install from the zip

1. Download the zip: on a running CivicReady site it's at **`/downloads/civicready-extension.zip`**, and the practice form links to it. To build it yourself, run `npm run package:extension`. `npm run dev` and `npm run build` also build it, into `public/downloads/`.
2. Unzip it. You get a folder named `civicready-extension/` that contains `manifest.json`.
3. Open `chrome://extensions` (in Edge: `edge://extensions`) and turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped `civicready-extension` folder.
5. Pin **CivicReady** to the toolbar. Pages that were already open need a reload.

The extension calls the API at `http://127.0.0.1:3001` by default. To use another server, set its address in the popup's **Settings**.

For development you can also **Load unpacked** this `extension/` folder directly. It needs no build.

## Try it without installing (demo mode)

Open the practice form with `?demo=1`:

- Dev: `http://localhost:3000/demo/online-form.html?demo=1`
- Production: `https://<your-site>/demo/online-form.html?demo=1`

Add `&lang=si` or `&lang=ta` for Sinhala or Tamil help. Without `?demo=1`, click **Try the extension here** on the page; the page's language menu also switches the help language.

Demo mode runs the **real** `content.js`, `lib/formats.js` and `lib/i18n.js` in the page. `npm run package:extension` copies them to `public/demo/ext/`, and a small `chrome.*` shim stands in for the extension APIs:

- messages go to the same site's `/api/assist/form`
- settings are kept in `localStorage`
- `getURL` points at `demo/ext/`

So the dots, cards, red underlines and format checks look and behave exactly as they do in the installed extension. Typed values still never leave the page.

If the extension is installed too, don't also click its toolbar button on this page, or you'll get two sets of dots.

## Demo script

1. Open `/demo/online-form.html?demo=1`, or open it without `?demo=1` and use the installed extension's **Help me fill this page** button. It's a fictional police-clearance-style practice form, titled "CivicReady practice form, not an official site".
2. Point at the NIC field to see its card. Type `12345` and click away: a red underline and a fix hint appear. Type `961234567V` and the underline clears.
3. Switch the language to සිංහල or தமிழ். The cards update in that language.

## Settings (in the popup)

- **CivicReady server address**: default `http://127.0.0.1:3001`. When you choose another address, Chrome asks for permission to reach it.
- **CivicReady app address**: used for the **Ask CivicReady** and **Open the full guide** links. Default `http://localhost:3000`.

## Server side

- `server/assist/formGuide.ts` handles `POST /api/assist/form`.
- It accepts `chrome-extension://<id>` origins on this route only. The manifest carries a public `key`, so the extension's id is always `ioojebelioheefhmlfapbeibijfofemn`, on every machine. In production the server accepts only that id unless `ALLOWED_EXTENSION_IDS=<id>[,<id>…]` says otherwise (set it when the Chrome Web Store gives the published extension its own id). In development any extension id is accepted.
- The JSON body limit on this route is 64 kB. Other routes keep their own limits.

## Files

| File | Purpose |
|---|---|
| `manifest.json` | MV3 manifest: popup, module service worker, content script on all pages at `document_idle`, `storage` permission. |
| `background.js` | Calls the server and caches answers per page structure. |
| `content.js` | Reads labels, draws the dots, cards and underlines in a closed Shadow DOM, and runs the format checks. |
| `popup.html`, `popup.js`, `popup.css` | Language, "Help me fill this page", "Always help on this site", and the server and app addresses. |
| `lib/formats.js` | On-device format checks (tested by `lib/formats.test.ts`). |
| `lib/i18n.js` | Every UI string in English, Sinhala and Tamil, plus the settings defaults (tested by `lib/i18n.test.ts`). |
| `icons/` | Generated by `node scripts/extension/make-icons.mjs`. |

Packaging: `scripts/extension/package.mjs` (tested by `scripts/extension/package.test.ts`) writes the zip with Node built-ins only and copies the demo scripts. Both outputs are git-ignored.

Pages can keep controls out of the scan by putting `data-civic-ignore` on them or on a parent element.
