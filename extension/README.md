# CivicReady browser extension

Grammarly-style help for online government forms, PDFs, images, and any webpage content, in English, සිංහල and தமிழ். It's a Chrome Manifest V3 extension that also loads in Microsoft Edge. There is no build step: the files in this folder are the extension.

## What it does

- It stays quiet until you click **Help me with this page** or **Scan visible screen** in the toolbar popup, right-click (**CivicReady: Scan & explain… / Explain this image / Explain selected text**), or tick **Always help on this site** for that site.
- **HTML forms**: reads the form's **labels** only (never what you type) and sends them to `POST /api/assist/form`, adding dots, guidance cards, and on-device format checks.
- **PDF windows, images, and any content**: captures the visible tab or image (or reads the page text / selection) on explicit user request and sends it to `POST /api/assist/content`. Numbered markers appear directly over PDF form boxes or image regions, alongside a plain-language summary, key points, and next steps in the CivicReady panel (with a **Re-scan current view** button as you scroll through PDF pages).
- **On-device format checks** (NIC, phone, date, postal code, email, full name) run inside the page while you type. A problem shows a red underline and a fix hint. These checks never make a network call.
- One server call per page structure or content snapshot: the service worker caches answers in `chrome.storage.session`.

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

## Live help in the CivicReady tab

Open an online application in CivicReady (for example `/helper/passport-renewal/online`) and click **Open the official site**. That turns the helper on for the portal and opens it in a new tab.

- On the portal tab, the helper reads the screen's title, headings and field labels (never values) and shows its dots and cards as usual.
- It also sends those labels to the service worker, which passes them to every open CivicReady tab. The content script on the CivicReady tab relays them to the page with `window.postMessage`, on the page's own origin only. The relay only runs when the page has `<meta name="civicready-app">` and its origin is the **CivicReady app address** in Settings (or `localhost:3000` / `127.0.0.1:3000`).
- The CivicReady tab shows that screen's real boxes and asks Civic AI to explain each one in the app's language. Focusing a box on the portal highlights its card. Moving to the next screen (including hash routes like `#/application`) updates the tab.

Nothing about a portal's screens is written by hand in CivicReady: if the extension isn't installed, the page says so and links to `/extension`.

## Settings (in the popup)

- **CivicReady server address**: default `http://127.0.0.1:3001`. When you choose another address, Chrome asks for permission to reach it.
- **CivicReady app address**: used for the **Ask CivicReady** and **Open the full guide** links. Default `http://localhost:3000`.

## Server side

- `server/assist/formGuide.ts` handles `POST /api/assist/form` (64 kB JSON limit).
- `server/assist/contentGuide.ts` handles `POST /api/assist/content` (6 MB JSON limit for optional resized viewport/image captures + page text).
- Both routes accept `chrome-extension://<id>` origins. The manifest carries a public `key`, so the extension's id is always `ioojebelioheefhmlfapbeibijfofemn`, on every machine. In production the server accepts only that id unless `ALLOWED_EXTENSION_IDS=<id>[,<id>…]` says otherwise (set it when the Chrome Web Store gives the published extension its own id). In development any extension id is accepted.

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
