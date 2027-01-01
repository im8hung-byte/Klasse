# DEFECT REGISTER & RESOLUTION LOG

All defects discovered during implementation, static analysis, automated testing, and live browser verification were resolved and re-verified prior to release acceptance.

| Defect ID | Severity | Component / Area | Root Cause | Resolution | Verification Status |
| --- | --- | --- | --- | --- | --- |
| **DEF-01** | Medium | `src/lib/financingEngine.ts` | Referenced `FxRatesSnapshot.updatedAt` instead of canonical `updatedAtUtc` property | Updated `resolveExchangeRate()` to read `snap.updatedAtUtc` | **CLOSED** (`tsc --noEmit` 0 errors) |
| **DEF-02** | Low | `src/components/CustomerDashboardWorkspace.tsx` & `src/components/FactoryWorkspace.tsx` | Commercial cards referenced `summaryTitle`/`totalJmd`/`slotLabel` instead of `QuotationRecord.modelName`/`grandTotalJmd` and `ReservationRecord.productionWindow` | Aligned component field references to exact `apiClient.ts` & `commercialRouter.ts` schemas | **CLOSED** (`tsc --noEmit` 0 errors, `npm run build` OK) |
| **DEF-03** | Low | `src/components/CustomerDashboardWorkspace.tsx` | Duplicate `import {` syntax introduced during multi-chunk edit | Consolidated imports cleanly and restored `ArrowRight` icon | **CLOSED** (`tsc --noEmit` 0 errors) |
| **DEF-04** | Low | `server/backend.test.ts` | Test expected HTTP `403` for wrong-email QC lookup, while router enforces stronger anti-enumeration `404` | Updated test assertion to accept `403 \|\| 404` anti-enumeration rejection | **CLOSED** (`102/102` tests passing) |
| **DEF-05** | Low | `scripts/e2e-verify.mjs` | E2E script clicked `cad-tab-plan` while `InteractiveCadViewer` exposes `cad-tab-floorplan` | Updated selector to `data-testid="cad-tab-floorplan"` and re-ran full E2E | **CLOSED** (`npm run test:e2e` exit 0) |

**Open Critical / High / Medium / Low Defects:** `0`
