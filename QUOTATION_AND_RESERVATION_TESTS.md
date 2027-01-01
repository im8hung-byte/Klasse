# QUOTATION & PRODUCTION SLOT RESERVATION VERIFICATION

This record verifies the SQL-backed Formal Quotation Engine (`QT-...`), Production Slot Reservation Engine (`RES-...`), Payment Milestone Reconciliation, and Illustrative Financing Estimator.

## 1. Database Schema & Server Endpoints

- **SQL Tables (`server/db.ts` — dual SQLite 3 & PostgreSQL 16 DDL):**
  - `quotations`: Stores unique `QT-...` reference, optional `user_id`, customer details, canonical `preset_id`/`model_name`, `cassette_count`, serialized `config_json`, itemized `bom_json`, reconciled `milestones_json`, currency, `subtotal_jmd`, `customization_jmd`, `allowances_jmd`, `tax_jmd`, `grand_total_jmd`, `status`, `valid_until` (+30 days), explicit `terms_text`, `staff_notes`, `approved_by`, `approved_at`.
  - `reservations`: Stores unique `RES-...` reference, optional `quotation_id`/`user_id`, customer details, `production_window` (`YYYY-MM`), `deposit_pct` (10%), `deposit_jmd`, `grand_total_jmd`, `config_json`, `status`, explicit `cancellation_policy`.
- **Routes (`server/routes/commercialRouter.ts`):**
  - `POST /api/quotations`, `GET /api/quotations/lookup`, `GET /api/customer/quotations`, `GET /api/staff/quotations`, `PATCH /api/staff/quotations/:id`
  - `GET /api/reservations/availability`, `POST /api/reservations`, `GET /api/customer/reservations`, `GET /api/staff/reservations`, `PATCH /api/staff/reservations/:id`

## 2. Automated Integration & Business-Rule Verification

| Test Case | Source Test | Expected Outcome | Result |
| --- | --- | --- | --- |
| Authoritative server price recalculation on `POST /api/quotations` with custom finishes & kitchen upgrade | `server/backend.test.ts` | Server computes exact 96 cassettes + customization subtotal + `grandTotalJmd` (`201 Created`, `QT-...` ID) | **PASS** |
| Email-verified private quotation lookup (`GET /api/quotations/lookup`) | `server/backend.test.ts` | Matching email returns `200`; mismatched email rejected (`403`/`404`) | **PASS** |
| Staff quotation approval workflow (`PATCH /api/staff/quotations/:id`) | `server/backend.test.ts` | Authenticated staff updates status to `Approved & Issued` and logs audit trail | **PASS** |
| Live production slot availability (`GET /api/reservations/availability`) | `server/backend.test.ts` & `e2e-verify.mjs` | Returns 4 upcoming monthly mill windows with live `remainingSlots` out of capacity `4` | **PASS** |
| Transactional slot reservation + duplicate guard (`POST /api/reservations`) | `server/backend.test.ts` | First booking succeeds (`201`, `RES-...`, `remainingSlots - 1`); duplicate email + window rejected with `409 Conflict` | **PASS** |
| Staff cancellation releases capacity (`PATCH /api/staff/reservations/:id`) | `server/backend.test.ts` | Setting status `Cancelled` immediately restores `remainingSlots` to prior capacity | **PASS** |
| 100%-reconciled JMD & USD payment schedule + admin FX override | `src/lib/expansionEngines.test.ts` | Stages sum strictly to 100%, remaining balance hits `0`, admin USD override applied cleanly | **PASS** |
| Illustrative financing estimator qualification | `src/lib/expansionEngines.test.ts` | Computes amortized periodic installment with `isIllustrative: true` and explicit non-binding lender disclaimer | **PASS** |
| Live browser Request Quote & Slot Availability drawer | `scripts/e2e-verify.mjs` | Submitting quote in `RequestDrawer` persists SQL `QT-...` confirmation; switching to Reserve tab loads `>= 4` live slot options | **PASS** |
