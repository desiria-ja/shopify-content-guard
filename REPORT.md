# Line A Report: Shopify Content Guard

作成日: 2026-08-09

## 1. 競合と需要の実測

採用ルール: 実際に開けたページの画面上に出た数字だけを採用。開けないものは採用しない。

### Shopify App Storeで開けた一次ページ

| 対象 | 開けたURL | 画面上の価格 | 画面上のレビュー数 | 画面上の低評価/不満 |
|---|---|---:|---:|---:|
| ChatGPT-AI Product Description / StoreYa | https://apps.shopify.com/product-description-ai | Free, $15/月, $30/月, $100/月 | 331 | 1星 3件、2星 0件、3星 4件 |
| Tidio - Live Chat & AI Chatbot | https://apps.shopify.com/tidio-chat | Free, $29/月, $29/月, $39/月 | 1,248 | 1星 49件、2星 20件、3星 12件 |
| Avada AI SEO Image Optimizer | https://apps.shopify.com/avada-seo-suite | Free, $34.95/月, $99/月 | 4,329 | 1星 56件、2星 9件、3星 10件 |

注: StoreYaは詳細ページでレビュー329件、レビュー一覧で331件と表示が食い違った。価格は詳細ページ、レビュー件数はレビュー一覧の画面値を採用した。Tidioも詳細ページ1,248件、1星フィルタ画面1,247件の食い違いがあったため、総レビュー数は詳細ページの画面値を採用した。

一次確認メモ:

- StoreYa詳細: `https://apps.shopify.com/product-description-ai` 価格 $15/$30/$100、詳細ページ上レビュー329件。
- StoreYaレビュー一覧: `https://apps.shopify.com/product-description-ai/reviews` レビュー331件、1星3件。
- StoreYa 1星フィルタ: `https://apps.shopify.com/product-description-ai/reviews?ratings%5B%5D=1` 1星3件と3件の本文を確認。
- Tidio詳細: `https://apps.shopify.com/tidio-chat` レビュー1,248件、$29/$39。
- Tidio 1星フィルタ: `https://apps.shopify.com/tidio-chat/reviews?ratings%5B%5D=1` 1星49件、Q&Aエクスポート不可1件を確認。
- Avada詳細: `https://apps.shopify.com/avada-seo-suite` レビュー4,329件、$34.95/$99、1星56件。
- Shopify CSV仕様: `https://help.shopify.com/ja/manual/products/import-export/using-csv` SEO title最大70文字、SEO description最大320文字、CSVインポート時の上書き挙動を確認。

### 不満の実数

| 不満 | 実測件数 | 根拠 |
|---|---:|---|
| 商品説明欄だけでなくSEOブロックも上書きする | 1件 | StoreYa 1星レビュー3件のうち1件。2023-09-22レビューに、商品説明欄とSEO欄の両方が変わり、同じ内容が入ると表示されていた |
| 同じ内容を商品説明とSEO欄に入れる | 1件 | 同上 |
| アンインストール後に請求 | 1件 | StoreYa 1星レビュー3件のうち1件。2026-03-26レビュー |
| 無関係な説明生成 | 1件 | StoreYa 1星レビュー3件のうち1件。2024-01-17レビュー |
| Tidioで顧客の質問と回答をエクスポートできない | 1件 | Tidio 1星レビュー49件フィルタの1ページ目に1件。2026-07-13レビュー |
| Avada AI SEOでSEO低下/古い提案/自然文破壊 | 数えられなかった | 1星レビュー画面は開けたが、今回開けた範囲では指定不満の件数を数え切れていない |

### 需要として採用する数字

- StoreYa系AI商品説明アプリ: $30/月プラン、レビュー331件、1星3件。そのうち「SEO欄上書き/同文投入」は1件。
- Tidio: $29/月または$39/月プラン、レビュー1,248件、1星49件。そのうち「Q&Aエクスポート不可」は開けた範囲で1件。
- Avada AI SEO: $34.95/月プラン、レビュー4,329件、1星56件。ただし指定不満の件数は今回数えられなかった。

結論: 件数として最も明確に数えられたのはStoreYaの「商品説明とSEO欄を分けずに壊す」不満1件。件数は小さい。したがって、アプリストア掲載を前提にした新規Shopifyアプリは作らない。公開リポジトリで、Shopify CSVインポート前に破壊的変更を止めるCLIだけを作る。

## 2. 作るものの仕様

名称: Shopify Content Guard

仕様:

- Shopify商品CSVの「編集前」と「インポート予定」を比較するNode.js CLI。
- 商品説明、SEO title、SEO descriptionを対象にする。
- SEO title/SEO descriptionが変更された場合は、明示オプション `--allow-seo` なしでは失敗する。
- 商品説明とSEO descriptionが同一になった場合は失敗する。
- 商品説明が空になる場合は失敗する。
- SEO titleが70文字超、SEO descriptionが320文字超の場合は失敗する。
- 変更された商品の元データをrollback CSVとして出力する。
- Shopifyアプリではない。OAuth、ストア書き込み、Merchant権限、サポート通話を持たない。

想定価格:

- OSS版: 無料。
- 有料化する場合のみ、PaddleまたはStripe Managed Paymentsで月額$9相当を検討。当社が販売者にならない。
- 公開6週間のkill基準を越えるまでは課金実装をしない。

## 3. 動く最小実装

配置:

- `package.json`
- `bin/shopify-content-guard.js`
- `src/csv.js`
- `src/guard.js`
- `src/cli.js`
- `test/csv.test.js`
- `test/guard.test.js`
- `demo/products-before.csv`
- `demo/products-after-risky.csv`
- `demo/report.json`
- `demo/rollback.csv`

実行:

```bash
npm test
node bin/shopify-content-guard.js --before demo/products-before.csv --after demo/products-after-risky.csv --out demo/report.json --rollback demo/rollback.csv
```

検証結果:

- `npm test`: 6件成功。
- デモCLI: `ok: false`, `fail=2`, `rollback_rows=1`, exit code 1。危険CSVを止める挙動を確認。

## 4. 公開できる成果物

公開用READMEを作成済み: `README.md`

技術フォーラム投稿案:

タイトル: Stop AI Shopify CSV imports from overwriting your SEO fields

本文:

I found a failure mode in Shopify product-copy workflows: AI-generated descriptions can accidentally overwrite SEO title/description fields, or paste the same body copy into the SEO description. I made a small Node.js CLI that compares a Shopify product CSV before/after import, fails on risky SEO changes, and writes a rollback CSV. It is not a Shopify app and does not need store access.

Repo demo:

```bash
node bin/shopify-content-guard.js --before demo/products-before.csv --after demo/products-after-risky.csv --out demo/report.json --rollback demo/rollback.csv
```

## 5. kill基準

公開から6週間で次のどちらも未達なら停止:

- 有効化ユーザー10人
- 有料1件

有効化ユーザーの定義:

- GitHub Issue/Discussion/Forum返信で、実CSVまたはデモCSVに対してCLIを実行したことが確認できるユーザー。

## 6. この線を捨てるべき理由

不満の実数が小さい。今回、StoreYaの1星レビュー3件中1件として「SEO欄上書き/同文投入」は確認できたが、月商173万円に必要な180〜360課金件数を支える需要量は数えられていない。Shopify App Store検索が新規アプリの流通に効かない既知障害もあるため、公開リポジトリ経由で6週間以内に反応が出なければ、この線は捨てるべき。
