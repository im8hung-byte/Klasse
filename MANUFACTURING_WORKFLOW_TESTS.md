# MANUFACTURING WORKFLOW & MILL QC VERIFICATION

This document records end-to-end verification of Kingston Mill shop operations, order lifecycle stages, staff commercial management, and customer-visible quality-control (QC) checkpoints.

## 1. Operational Workflow Architecture

- **Mill Fabrication Stations (`src/lib/factoryState.ts`, `src/components/FactoryWorkspace.tsx`):**
  - Bay 01 Lumber & Prep -> Bay 02 CNC Dado Routing (`0.502 in ± 0.015`) -> Bay 03 Edge-Bolt Dry Fit (`±0.020 in M12`) -> Bay 04 Cedar Oil Cure & Flatbed Dispatch.
- **Quotes, Slots & QC Staff Desk (`data-testid="staff-tab-commercial"`):**
  - Staff review and approve/convert formal quotations (`PATCH /api/staff/quotations/:id`).
  - Staff confirm wire deposits or cancel/release production slot reservations (`PATCH /api/staff/reservations/:id`).
  - Staff record signed QC checkpoints (`POST /api/staff/qc-records`) into SQL table `mill_qc_records` with `order_id`, `batch_id`, `checkpoint`, `measured_value`, `status` (`Pass` / `Rework` / `Hold`), `inspector_name`, `inspected_at`, and `notes`.
- **Customer Order Tracking Visibility (`src/components/CustomerTrackOrderView.tsx`):**
  - `GET /api/orders/:id/qc?email=...` verifies the requester email against the persisted order before returning signed QC checkpoints.
  - Displayed live inside the `Mill Quality-Control Checkpoints` ledger alongside the 4-stage fabrication progress bar, wire milestone ledger, mill batch card, and coordinator chat.

## 2. Verified Manufacturing & Security Tests

| Test Case | Test Suite | Result |
| --- | --- | --- |
| Order creation generates linked mill batch with authoritative server cassette count & JMD total | `server/backend.test.ts` | **PASS** |
| Staff logs signed QC checkpoint (`CNC Dado Groove Tolerance`, `0.502 in`, `Pass`) persisted in SQL | `server/backend.test.ts` | **PASS** |
| Customer reads QC checkpoints for verified order email (`200 OK`, exact checkpoint payload) | `server/backend.test.ts` | **PASS** |
| Unauthorized / mismatched email blocked from reading order QC records (anti-enumeration `404`) | `server/backend.test.ts` | **PASS** |
| Customer coordinator messaging enforces account/email ownership (`403` for cross-customer attempt) | `server/backend.test.ts` | **PASS** |
| Staff backup export & transactional restore preserve SQL integrity with SHA-256 checksum | `server/backend.test.ts` | **PASS** |
