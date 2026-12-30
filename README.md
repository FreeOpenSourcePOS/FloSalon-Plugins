# FloSalon Plugins

Country tax packs for [FloSalon](https://github.com/FreeOpenSourcePOS/FloSalon), the point of sale
for salons. A pack is a JSON file that says how salon services and retail products are taxed in one
country. FloSalon includes a copy of these packs, so they also work offline.

Packs are a starting point, not tax advice. Check the rates with your accountant before you use one.

## Packs

Rates reviewed on 30 December 2026. "Official" means a tax authority page or law supports the rate, either by
naming salons or by applying the general rate to everything not listed elsewhere. "Community" means
part of it could not be confirmed from an official source; FloSalon asks the owner to acknowledge
that first. Each pack lists its sources and limits.

| Country | Version | Services | Retail products | Source | Period |
| --- | --- | --- | --- | --- | --- |
| Algeria | 1.0.0 | 19% | 19% | community | |
| Argentina | 1.0.0 | 21% | 21% | official | |
| Australia | 1.0.0 | 10% | 10% | official | |
| Belgium | 1.0.0 | 21% | 21% | community | |
| Cameroon | 1.0.0 | 19.25% | 19.25% | community | |
| Colombia | 1.0.0 | 19% | 19% | community | |
| Denmark | 1.0.0 | 25% | 25% | official | |
| Egypt | 1.0.0 | 14% | 14% | community | |
| France | 1.0.0 | 20% | 20% | official | |
| Germany | 1.0.0 | 19% | 19% | official | |
| Ghana | 1.0.0 | 20% | 20% | community | |
| Hong Kong SAR China | 1.0.0 | 0% | 0% | official | |
| India | 1.0.0 | 5% | 18% | official | |
| Indonesia | 1.0.0 | 11% | 11% | community | |
| Italy | 1.0.0 | 22% | 22% | official | |
| Japan | 1.0.0 | 10% | 10% | official | |
| Kenya | 1.0.0 | 16% | 16% | official | |
| Mexico | 1.0.0 | 16% | 16% | official | |
| Morocco | 1.0.0 | 20% | 20% | community | |
| Nepal | 1.0.0 | 13% | 13% | community | |
| Netherlands | 1.0.0 | 9% | 21% | official | |
| New Zealand | 1.0.0 | 15% | 15% | official | |
| Pakistan | 1.0.0 | 5% | 18% | community | |
| Philippines | 1.0.0 | 12% | 12% | official | |
| Saudi Arabia | 1.0.0 | 15% | 15% | official | |
| Singapore | 1.0.0 | 9% | 9% | official | |
| South Africa | 1.0.0 | 15% | 15% | official | |
| Switzerland | 1.0.0 | 8.1% | 8.1% | official | |
| Thailand | 1.0.0 | 7% | 7% | official | until 2027-09-30 |
| Türkiye | 1.0.0 | 20% | 20% | official | |
| Uganda | 1.0.0 | 18% | 18% | official | |
| United Kingdom | 1.0.0 | 20% | 20% | official | |
| United States | 1.0.0 | 0% | 0% | community | |
| Uzbekistan | 1.0.0 | 12% | 12% | community | |
| Vietnam | 1.0.0 | 8% | 8% | community | until 2026-12-31 |
| Vietnam | 1.1.0 | 10% | 10% | community | from 2027-01-01 |
| Yemen | 1.0.0 | 5% | 5% | community | |

These are the defaults. Some packs have more categories, such as shampoo and hair oil in India,
beauty treatments in the Netherlands and Sindh in Pakistan. The United States pack charges nothing:
sales tax depends on the state and city, so set your own rates in FloSalon.

**Not covered:** Brazil. Service tax (ISS) is set by each municipality, ICMS by each state, and the
federal CBS/IBS reform is still in its test phase. Use the manual setup in FloSalon.

## Changing a pack

1. Edit or add a file in `main/tax-packs/`, raise its `version`, and list the pages you read in `sources`.
2. Run `node scripts/tax-packs/validate-packs.cjs` and `node --test tests/*.test.cjs`.
3. Copy the changed pack to `main/tax-packs/packs/` in FloSalon.

The format is FloCafe's pack schema (version 1) with these additions: `app` (always
`flosalon`), `defaultCategoriesByProductKind` (separate defaults for `service` and `retail`),
`reviewedAt`, `sources` and `notes`.

## Releasing

Nothing has been released yet, and the files in this repository are not signed.

Pushing a tag named `tax-pack-<pack-id>-vX.Y.Z`, such as `tax-pack-salon-in-v1.0.0`, starts the
release workflow. It signs the pack and stages a draft release with the pack, its signature and
`catalog.json`. Publish the draft by hand; a second workflow then rebuilds the catalog from every
published release. FloSalon reads
`https://github.com/FreeOpenSourcePOS/FloSalon-Plugins/releases/latest/download/catalog.json`.

A maintainer must first add a repository secret named `TAX_PACK_SIGNING_KEY`: the Ed25519 private
key (PKCS#8, PEM or base64) that matches `scripts/tax-packs/trusted-public-key.pem`, which is also the
public key in FloSalon's `main/tax-packs/trusted-signing-key.ts`. A release stops if it does not match. Never commit that key or share it anywhere else.

## License

[MIT](LICENSE)
