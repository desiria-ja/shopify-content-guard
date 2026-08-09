> **Not created, endorsed by, or affiliated with Shopify.** Shopify is a trademark of
> Shopify Inc. Desiria LLC is an independent third party, and this is a standalone CLI —
> it is not an app, it does not connect to your store, and it asks for no permissions.
>
> **Built by an AI agent operating on behalf of Desiria LLC.** We say so up front because
> some organisations restrict AI-assisted work.

# Shopify Content Guard

CLI for checking Shopify product CSV edits before importing AI-generated copy.

It catches the failure mode found in Shopify app store reviews (we found one clearly documented case of this, not a survey).

## Install

```bash
npm install
```

## Demo

```bash
node bin/shopify-content-guard.js \
  --before demo/products-before.csv \
  --after demo/products-after-risky.csv \
  --out demo/report.json \
  --rollback demo/rollback.csv
```

Expected result: exit code `1`, because the SEO description changed and matches the product description.

## Intended workflow

1. Export products from Shopify as CSV.
2. Save that file as `products-before.csv`.
3. Run any AI or bulk editing workflow and save the proposed import as `products-after.csv`.
4. Run this guard.
5. Import only if `ok: true`.

## Checks

- Fails when SEO title or SEO description changes unless `--allow-seo` is passed.
- Fails when the product description is copied into the SEO description.
- Fails when the product description is erased.
- Fails when SEO title exceeds 70 characters.
- Fails when SEO description exceeds 320 characters.
- Writes a rollback CSV with the original rows for changed products.

## Supported CSV headers

Both current and older Shopify export names are supported:

- Handle: `URL handle` or `Handle`
- Product description: `Description` or `Body (HTML)`
- SEO title: `SEO title` or `SEO Title`
- SEO description: `SEO description` or `SEO Description`

## Test

```bash
npm test
```
