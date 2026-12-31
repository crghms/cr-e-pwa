# RICON Exhibition PWA — v0.4 Customer Visit Workflow

## New visit-first process
1. Enter employee name.
2. Tap 开始新客户接待. A visit can begin without a customer name.
3. Photograph the business card at any point during the visit, including after scanning products.
4. Scan a product QR code. On the product detail panel, tap 加入本次客户接待.
5. For each product independently, set status (待确认 / 有意向 / 已报价 / 已放弃 / 待跟进), quantity, final customer offer, currency and remarks.
6. Add overall visit notes or optionally fill company/contact details later.
7. Tap 完成本次接待. Incomplete visits remain resumable.
8. Export employee JSON. It includes visit records and business-card photos.
9. Import employee JSON files on the consolidation device and export the master Excel.

## Master workbook
- 客户接待总表: one row per visit
- 接待产品明细: one row per product per visit, with status, quantity and final offer
- Legacy sheets remain for backward compatibility.

## Privacy and limitations
- Visits and card photos are stored locally in IndexedDB. No automatic upload or OCR.
- Exported JSON contains contact details and card photos; transfer and store securely.
- Never commit real catalogue/customer data to this public repository.
- Test offline after the PWA assets and catalogue are cached.
