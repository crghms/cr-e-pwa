# RICON Exhibition PWA — End-to-End Rehearsal v0.2

## Purpose
A full workflow rehearsal using fictional products and customers. All catalogue, customer and selection data stays in each device's IndexedDB unless an employee explicitly exports a file.

## v0.2 workflow
1. Enter employee name.
2. Load the 10-item demo catalogue or import XLSX/CSV/JSON.
3. Optionally select product photos; image filenames should match the product item number.
4. Export the shared catalogue JSON and import that same file on every employee phone.
5. Generate/print QR labels. The QR value is the catalogue QR ID, not the product details.
6. Create customer records including company, contact, phone, email, offer, notes and optional business-card photo.
7. Scan a QR or manually enter its ID, select a customer, enter quantity/remark and save.
8. Each employee exports their employee JSON file.
9. On one consolidation device, import all employee JSON files. Records are merged by unique record ID.
10. Export the master Excel workbook (customer, selection, follow-up and employee summary sheets).

## Test checklist
- Load all 10 demo products.
- Export shared catalogue JSON and import it into a second device/browser profile.
- Generate labels and verify at least 3 QR IDs match the imported catalogue.
- Create at least 2 fictional customers, one with a business-card image.
- Save at least 3 product selections across the two customers.
- Export employee JSON from two separate devices (or separate browser profiles).
- Import both JSON files into the consolidation device; repeat one import to confirm duplicates are skipped.
- Export and inspect the master XLSX.
- Repeat core workflow in airplane mode after installation and data preparation.

## Catalogue fields
Recognized English/Chinese headers include itemNo/sku/图片名称, series/系列, name/描述, description/描述, packaging/包装, price/价格, currency/币种, moq/MOQ, remark/备注, factory/工厂, dimensions/尺寸, imageName/图片名称, QR_UID/qrId.
For images, use filenames matching item number, e.g. 26AWA-018.jpg.

## Important limitations
- This is a prototype, not a production release. The import supports the first worksheet of XLSX/CSV and JSON; complex Excel layouts, embedded Excel pictures, formulas and merged-cell templates are not guaranteed.
- Photos can be attached as separate image files by matching filenames. The customer business-card photo is stored in employee export JSON; it is not embedded into XLSX.
- The shared catalogue JSON contains product photos as data URLs if attached; keep test data small. A large 8,000-SKU catalogue needs image resizing, chunked import and performance testing before use.
- Employee JSON files include customer and selection records from that device. Handle as confidential and transfer securely. Nothing is automatically uploaded.
- Browser local storage may be cleared by the operating system. Export employee data regularly.
- GitHub repository is public: never commit real catalogue data, prices, photos, customer or employee data.
