# Hari's Treasure Ledger — Deploy & Get an APK (Phone-Only Guide)

All files are now flat (no subfolders) so you can upload them from your phone's
file picker in one go.

## Step 1 — Get it on the web using GitHub (all on your phone)

1. Open **github.com** in Chrome and sign in (create a free account if you don't have one).
2. Tap the **+** icon (top right) → **New repository**.
   - Name it `treasure-ledger`
   - Set it to **Public**
   - Tap **Create repository**
3. On the new repo page, tap **Add file** → **Upload files**.
4. Tap **choose your files**, then select ALL of these at once from wherever you saved them:
   `index.html, app.js, styles.css, manifest.json, sw.js, icon-192.png, icon-512.png`
5. Scroll down, tap **Commit changes**.
6. Now go to the repo's **Settings** tab → **Pages** (left menu).
   - Under "Build and deployment" → Source: **Deploy from a branch**
   - Branch: **main**, folder: **/ (root)** → **Save**
7. Wait about a minute, then refresh that Pages settings screen — it'll show your live link:
   `https://<your-username>.github.io/treasure-ledger/`
8. Open that link in Chrome. Confirm the app actually loads and works properly — test adding an entry before moving on.

## Step 2 — Turn it into an APK

1. In Chrome, go to **pwabuilder.com**.
2. Paste your GitHub Pages URL from Step 1, tap **Start**.
3. It scans the site (reads `manifest.json`) — you should see green checks for Manifest and Service Worker.
4. Tap **Package for Stores** → **Android**.
5. Keep the defaults, tap **Generate**, then **Download** the `.apk` file.
6. Open your **Downloads** folder, tap the `.apk`.
7. Android will ask to allow "install from this source" the first time — allow it, then **Install**.

Done — it'll sit on your home screen like any other app.

## Notes
- All your data (transactions, ledgers, budgets, goals) lives **only on your phone**
  in the app's local storage — nothing is sent anywhere. Use the **Export CSV**
  button in the Transactions tab occasionally as a backup, since uninstalling
  the app or clearing its storage will erase everything.
- If GitHub feels like a hassle, the alternative is **Netlify Drop**
  (netlify.com/drop) — but that works far more reliably from a laptop, since
  dragging a whole folder in from a phone browser is unreliable.
