# RICON Exhibition PWA — Prototype v0.1

Employee-only offline exhibition scanner proof of concept.

## Included
- PWA manifest and service worker.
- Bundled jsQR QR decoder and SheetJS XLSX library (no runtime CDN).
- Rear camera scanning through getUserMedia.
- Local JSON catalogue import for this initial test.
- IndexedDB storage for catalogue, employee/client session and selections.
- XLSX export and JSON backup.
- Three dummy products only.

## Enable GitHub Pages
1. Open repository Settings, then Pages.
2. Select Deploy from a branch.
3. Choose branch main and folder /(root), then Save.
4. Wait for deployment. Expected URL: https://crghms.github.io/cr-e-pwa/

## First test
1. Open the HTTPS URL in Safari on iPhone or Chrome on Android.
2. Confirm diagnostics show HTTPS secure context.
3. Add to Home Screen / install.
4. Open installed app and choose Load demo catalogue.
5. Allow camera access and scan QR codes with the three demo IDs.
6. Save a client selection and export XLSX.
7. Fully close the app, enable airplane mode, relaunch and repeat.
8. Record device/browser and results. Real-device tests remain pending.

## Security and limitations
- This repository is public. Never commit real RICON product data, photos, prices, client details, employee records or exports.
- Only generic app code and dummy test data belong here.
- This version imports JSON, not the final RICON Excel master.
- No QR label generator or desktop consolidation utility is included yet.
- Browser storage can be cleared or evicted. Export backups daily.
- HTTPS is required for camera and service worker outside localhost.
- No physical-device, mainland-China-accessibility or airplane-mode acceptance test has yet passed.
