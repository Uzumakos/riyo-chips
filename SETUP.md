# Riyo chips PWA — setup guide

A light, installable ordering app (Android + iOS) for Riyo chips. No build step: plain HTML, CSS and JavaScript.
Data lives in a Google Sheet through a Google Apps Script web app. Hosting is free on Vercel.

```
riyo-chips/
├── index.html            customer app (welcome, home, product, cart, profile)
├── admin/                separate "Riyo Admin" app: index.html, manifest, service worker
├── robots.txt            keeps search engines out of /admin
├── config.js             ← paste your Apps Script URL here
├── manifest.webmanifest  PWA manifest (name, icons, colours)
├── sw.js                 service worker (offline app shell)
├── vercel.json           headers for the service worker
├── css/style.css
├── js/core.js            pricing, promos, loyalty, WhatsApp text (shared with the backend)
├── js/i18n.js            Kreyòl / Français / English
├── js/hands.js           illustrated man/woman hand holding the pack
├── js/api.js             talks to Apps Script, or runs a DEMO backend in the browser
├── js/app.js, js/admin.js
├── assets/               logo, product photos, pack cut-out (pack.png)
├── icons/                app icons (192, 512, maskable, Apple touch)
└── apps-script/          Code.gs, Core.gs, appsscript.json
```

## 1. Try it locally (demo mode)

With `API_URL` empty in `config.js`, the app runs in **demo mode**: orders, products and settings are stored in the
browser only. Admin PIN in demo mode: `1234`.

```bash
cd riyo-chips && python3 -m http.server 8080
# customer app: http://localhost:8080   ·   admin: http://localhost:8080/admin/
```

## 2. Google Sheet + Apps Script backend

The sheet **Riyo chips – Data** is already in your Google Drive, with one tab per thing the app saves:
**Orders**, **Products**, **Zones**, **Promos**, **Loyalty**, **Reviews**, **Settings** and **Customers**. Keep the tab names and
the first-row headers exactly as they are, because the script reads them by name. Starter rows: the plantain chips
product at 125 HTG, four example delivery zones (change or delete them), the example promo code `BYENVINI` (10% off
from 250 HTG) and the default settings.

Connect it to the app (about 10 minutes, best done on a computer):

1. Open **Riyo chips – Data**, then **Extensions → Apps Script**. A new script project opens, linked to this sheet.
   Rename it **Riyo chips API**.
2. In `Code.gs`, delete what is there and paste all of `apps-script/Code.gs`.
3. Click **+ → Script**, name it `Core`, and paste all of `apps-script/Core.gs`.
4. Project Settings (gear icon) → tick **Show "appsscript.json" manifest file in editor**. Back in the editor, open
   `appsscript.json` and replace it with `apps-script/appsscript.json`. Save (Ctrl+S).
5. Choose the function **setup** in the toolbar and press **Run**. Google asks for permission the first time:
   choose your account, then *Advanced → Go to Riyo chips API (unsafe)* → *Allow* (it's your own script).
   `setup` keeps the rows already there, sets the text formats and creates the admin PIN. Open **Execution log**
   to read the PIN. To pick your own, go to Project Settings → Script properties → `ADMIN_PIN`.
6. **Deploy → New deployment** → type **Web app**. Description "v1", Execute as **Me**, Who has access **Anyone**.
   Press **Deploy** and copy the **Web app URL** (it ends in `/exec`).
7. Paste it in `config.js`:
   ```js
   API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec",
   ```
8. Test it: open the URL with `?action=config` at the end in a browser. You should see `{"ok":true,...}` with the
   product and zones. Then open `/admin/`, log in with the PIN and fill in **Paramèt** (WhatsApp, MonCash and NatCash
   numbers) and **Zòn** (your real areas and fees).

> After any change to `Code.gs`: **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**.
> The URL stays the same.

## 3. Deploy on Vercel

1. Push the `riyo-chips` folder to a GitHub repository (private is fine).
2. On vercel.com: **Add New → Project → Import** the repo. Framework preset: **Other**. No build command,
   output directory `.` (root).
3. Deploy. Later, add your custom domain in **Project → Settings → Domains**.
4. Each time you change files, bump `VERSION` in `sw.js` so phones fetch the new version.

Install on a phone: Android (Chrome) shows **Install app**; on iPhone (Safari) tap **Share → Add to Home Screen**.
The profile screen also has an **Install** button with these steps.

## 4. The admin is a separate app

The customer app has no link to the admin. Only people who know the address can open it:

- **Address:** `https://<your-vercel-project>.vercel.app/admin/` (the old `/admin.html` redirects there).
- **Install it as its own app:** open `/admin/` on the owner's phone, then Chrome → *Install app*, or Safari →
  *Share → Add to Home Screen*. It installs as **Riyo Admin** with its own dark icon, separate from the customer
  **Riyo chips** app.
- **Hidden from search engines:** `noindex` on the page, an `X-Robots-Tag` header from `vercel.json` and
  `robots.txt`. The customer app's offline cache never stores the admin files.
- **Still protected by the PIN** (`ADMIN_PIN` in Apps Script; 5 wrong tries lock it for 10 minutes).

**Later, with your custom domain:** you can give the admin its own sub-domain, e.g. `admin.riyochips.com`.
In Vercel → Project → Settings → Domains, add both `riyochips.com` and `admin.riyochips.com` to the same project,
then add this rewrite at the top of `vercel.json` (replace the domain with yours):

```json
"rewrites": [
  { "source": "/", "has": [{ "type": "host", "value": "admin.riyochips.com" }], "destination": "/admin/" }
]
```

## 5. How an order flows

1. The customer picks the quantity, chooses a delivery **zone** (the fee comes from the Zones tab), enters name,
   WhatsApp number and address, picks **MonCash, NatCash or cash on delivery**, and confirms.
2. The server recalculates everything (prices, wholesale, promo, loyalty, delivery fee), saves the row in **Orders**
   and gives it a number like `R1001`.
3. **WhatsApp confirmation**
   - Always available: the confirmation screen has a **Send the confirmation on WhatsApp** button that opens a chat
     with the business, with the full order already written.
   - In the admin page, each order has **Konfime sou WhatsApp**: it opens a chat with the customer with a
     confirmation message in the customer's language, and marks the order as confirmed.
   - Fully automatic (optional), pick one:
     - **n8n / webhook**: set the script property `WEBHOOK_URL`. Every new order is POSTed as JSON with ready-made
       texts (`text_client`, `text_shop`, `order`, `shop_whatsapp`), so your own WhatsApp agent workflow can send them.
     - **WhatsApp Cloud API** (Meta): set `WA_TOKEN`, `WA_PHONE_ID`, `WA_TEMPLATE_CLIENT` (approved template with 3
       body variables: name, order number, total), optionally `WA_TEMPLATE_OWNER` (order number, customer, total) and
       `WA_TEMPLATE_LANG` (default `fr`).
     When one of these succeeds, the customer sees "You'll get a confirmation message on WhatsApp".
4. **Payment**: MonCash/NatCash orders show the business number and the total to send, and the customer can type the
   transaction ID. The admin checks it and taps **Make peye** (mark paid). No payment API is connected.
5. Admin moves the order: Resevwa → Konfime → Sou wout → Livre (or Anile). The customer sees the status in
   **Profile → My orders**.

## 6. Features the admin can switch on/off (Paramèt)

| Feature | What it does |
|---|---|
| Boutik la ouvè | Turn off to stop taking orders (a notice shows on the app) |
| Kat fidelite | 1 stamp per pack delivered; at N stamps (default 10) the card resets and the customer gets a free pack to use at checkout (cheapest pack free). Stamps are credited when the order is marked **Livre**. See section 8. |
| Kòd pwomo | Promo codes: percent, fixed amount or free delivery, with minimum, expiry date and max uses |
| Avi kliyan | Customers leave reviews; they appear only after the admin approves them |
| Pri an gwo | Shops/resellers tick "I'm a shop" and get the wholesale price from a minimum quantity, per product |
| Kont kliyan | Customers can ask for an account at checkout; the admin sends a PIN on WhatsApp. See section 8. |

Also editable: products (names, descriptions and categories in 3 languages, price, wholesale price and minimum, photo,
pack cut-out for the hand animation, order, active), delivery zones and fees, and a home announcement in 3 languages.
The admin can also change the delivery fee of a single order.

## 7. Holiday logo (Santa hat)

There are two logos: `assets/logo.png` (normal) and `assets/logo-holiday.png` (with the Christmas hat).
In admin → **Paramèt → Logo**:

- **Otomatik** (default): the holiday logo shows from **12-01 to 01-06** each year (Christmas, Jan 1 Independence
  Day, Jan 2), then the normal logo comes back by itself. Change the two dates (MM-DD) for any other season.
- **Toujou logo nòmal** / **Toujou logo fèt**: force one logo.

The app icon on phones always uses the normal logo, because the icon of an installed app can't change by date.
For another holiday (Carnival, Easter…), replace `assets/logo-holiday.png` with that version and set its dates.

## 8. Customer accounts (PIN) and the loyalty card

**Accounts**
1. At checkout the customer ticks "I want an account" (shown when *Kont kliyan* is on in Paramèt). The order card in the admin gets a 🔑 badge and the customer appears in the **Kliyan** tab as *Mande kont*.
2. In **Kliyan**, the admin presses **Bay PIN**. A 6-digit PIN is shown once, with a button that opens WhatsApp to the customer with the message ready (Kreyòl, French or English, in the language the customer ordered in). If the PIN is lost, press **Nouvo PIN**: the old one stops working.
3. The customer opens Pwofil → **Konekte**, types their phone and PIN, and sees their orders and loyalty card. They stay signed in on that phone for 90 days or until they tap *Dekonekte*.
4. Safety: the sheet keeps only a scrambled version of the PIN (salted SHA-256, salt in Script Properties `PIN_SALT`), never the PIN itself. 5 wrong PINs lock the account for 15 minutes. **Bloke** in the admin cuts access at once.
5. The admin can also create an account directly with **Bay yon kliyan kont** (name + phone).

**Loyalty card**
- 1 delivered pack = 1 stamp (stamps are added when the admin marks the order *Livre*). Each stamp is a mini Riyo chips logo (the holiday logo during the holiday dates).
- At 10 stamps (setting `loyalty_stamps_needed`) the customer gets one free pack, the card resets to blank, and the next time they open the app they see a celebration with confetti. Extra stamps from a big order carry over to the new card (12 packs = 1 free pack + 2 stamps).
- Free packs wait in the `free_packs` column until used at checkout. The admin can correct stamps and free packs in the **Fidelite** tab.

## 9. Adding a new flavour

Admin → **Pwodwi → Nouvo pwodwi**. For the photo, put the image in `assets/` (or any public image link). For the
hand pictures, add photos of a Black man's and a Black woman's hand holding the new pack (transparent background, WebP or PNG) in **Foto men gason / Foto men fanm**; without them the app draws the hands around **pack_image**.

## 10. Things to fill in before going live

- Business WhatsApp number, MonCash and NatCash numbers + account names (admin → Paramèt)
- Delivery zones and fees (admin → Zòn) — the demo zones and fees are only examples
- Wholesale price and minimum (demo uses 110 HTG from 12 packs as an example; the sheet starts with it off)
- A new ADMIN_PIN
