# Working on FloSalon tax packs

- Packs live in `main/tax-packs/`, one JSON file each. They hold data only, never code.
- These are packs for salons. FloCafe's packs are for restaurants: never copy a rate from them.
- Never write a rate you cannot source. `sources` lists pages you have read. If no official page
  confirms the treatment of salon services, set `sourceType` to `community`. If you cannot
  determine a country, leave it out.
- Update `reviewedAt`, `sources` and `notes` whenever you change or re-check a rate.
- A published version never changes. Raise `version` for any change. When a rate changes on a known
  date, end the old version with `effectiveTo` and start the new one with `effectiveFrom`.
- Sources are unsigned. Never add a signature to a pack, and never create, request, read or commit
  a signing key. Only the release workflow signs, with a repository secret.
- FloSalon ships a copy in its own `main/tax-packs/packs/`. Keep the two in step.

Before you finish:

```sh
node scripts/tax-packs/validate-packs.cjs
node --test tests/*.test.cjs
```
