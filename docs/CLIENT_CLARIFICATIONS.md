# Client Clarifications & Production Sign-Off Checklist

The following areas are implemented cleanly and modularly according to the approved requirements, and require final client confirmation before production deployment:

1. **Roles & Self-Approval Policy**:
   - The 8 initial roles (`Super Admin`, `Admin`, `Farm Supervisor`, `Stock Verifier`, `Accountant`, `Feed Manager`, `Sales Manager`, `Farm Staff`) are seeded as suggested initial roles and can be edited or replaced via `/api/roles`.
   - Self-approval is **blocked by default** across all verification actions (`ALLOW_SELF_APPROVAL=false` and `role.allowSelfApproval=false`). Confirm with the client if any executive role should ever be explicitly permitted to self-approve.

2. **Egg Stock & Reverse Egg Productivity Assumptions**:
   - **Physical Closing Stock Entry**: Currently recorded as total physical egg count via `POST /api/poultry/stock/reverse-productivity`. Confirm whether the client will enter a single total count or per-category physical counts (`singleYolk`, `doubleYolk`, `cracked`).
   - **Rotten & Cracked Egg Handling**: Saleable egg stock tracks `singleYolk`, `doubleYolk`, and `cracked`, while `rotten` eggs are logged in `EggProduction` for quality audit without entering saleable inventory. Confirm if cracked eggs should be tracked separately in reverse productivity.
   - **Eggs Per Tray**: Configured via `EGGS_PER_TRAY=30`. Confirm if any tray sizes other than 30 eggs are used.

3. **Trip Expenses (Salaries & Allowances)**:
   - No salary or allowance calculation formulas were invented; `petrolExpenses`, `allowances`, `salaryEntries`, and `otherExpenses` accept explicit entered amounts and sum them server-side. Confirm if automated per-km or per-trip allowance rules are needed later.

4. **Purchase Rejection & Rebate Rules**:
   - Supports full `Return to Supplier` or `Accept with Rebate` using an explicit negotiated rebate amount (`0 <= negotiatedRebate <= originalAmount`). Partial-lot rejections or percentage-based rebate rules were intentionally not invented and require client confirmation if needed.

5. **Batch-wise Profit & Loss Attribution**:
   - Because egg sales are billed out of pooled daily `EggStock`, the `batch-pnl` report calculates direct batch costs (expenses/vaccinations) and egg yield per batch rather than inventing revenue allocation rules across pooled stock. Confirm how revenue should be attributed if batch-level P&L currency totals are required.

6. **MongoDB Replica Set Requirement**:
   - Multi-document ACID transactions (`session.withTransaction`) require MongoDB to run as a Replica Set (e.g., `rs0`) or `mongos` in staging/production. The backend explicitly checks topology support and refuses to silently degrade transactional safety.
