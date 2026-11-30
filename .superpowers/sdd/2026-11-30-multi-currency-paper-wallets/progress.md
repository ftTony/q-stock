# SDD ledger ¡ª plan: docs/superpowers/plans/2026-11-30-multi-currency-paper-wallets.md

Ruling: work on branch feat/multi-currency-paper-wallets (not main) ¡ª skill forbids implementing on main without consent; feature branch is standard ¡ª cost if wrong: extra merge step.

Pre-flight:
- T1¡úT4/T5: quoteCurrencyFor / PAPER_CURRENCIES consumed by fills and FX ¡ª aligned
- T2¡úT4/T5: wallet adjust/ensure consumed by convert and execute ¡ª aligned
- T3¡úT4: resolveTeachingRate consumed by convertFx ¡ª aligned
- T4¡úT5: convert/repay independent of fill path except shared wallets ¡ª aligned
- T5¡úT6/T7: serializeAccount wallets shape for APIs/UI ¡ª must match serialize output


Task 1: complete (tests: npx vitest run src/lib/trading/currencies.test.ts ¡ú 2 passed)

Task 2: complete (tests: npx vitest run src/lib/trading/wallets.test.ts ¡ú 3 passed)
Ruling: extracted TradingError to errors.ts to avoid wallets?execute cycle ¡ª cost if wrong: import path churn for callers still on execute re-export.

Task 3: complete (tests: fx-rates.test.ts ¡ú 5 passed)
Task 4: complete (tests: fx-convert+repay ¡ú 9 passed)
Ruling: Task4 buying power for FX uses USD wallet + avgCost gross until Task5 reporting equity ¡ª temporary; cost if wrong: FX borrow slightly off vs multi-currency equity.

Task 5: complete (tests: npx vitest run src/lib/trading/ ¡ú 32 passed)
Ruling: non-USD buy precheck uses quote wallet not reporting buyingPower ¡ª mixed units would false-reject/accept ¡ª cost if wrong: margin exposure not pre-capped on FX assets beyond risk gate.

Task 6: complete (APIs fx/repay/account wallets; typecheck exit 0)
Task 7: complete (ticket quote cash + portfolio FxConvertPanel; trading tests 32 passed)
Final review: self-review (no subagent tool / model unavailable)
Ruling: prisma generate EPERM while npm run dev locks DLL ¡ª restart dev to refresh client if needed ¡ª cost if wrong: runtime missing model until restart.
