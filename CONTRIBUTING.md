# 開発に参加するには

不具合の報告・機能の提案・プルリクエストを歓迎します。

## 準備

Node.js 22.22 以降が必要です。

```sh
git clone https://github.com/monou-jp/printfit.git
cd printfit
npm install
```

## ファイルの置き場所

| ファイル | 内容 |
|---|---|
| `printfit.js` | 本体。**編集するのはこのファイルだけです** |
| `printfit.min.js` | 圧縮版。`npm run build` で作る |
| `printfit.d.ts` | TypeScript の型定義 |
| `docs/index.html` | GitHub Pages の説明ページ |
| `docs/examples/` | サンプル |
| `docs/printfit.js` `docs/printfit.min.js` | Pages 用に写したもの。`npm run build` で作る |
| `docs/img/` | 説明ページの画像 |
| `test/` | テスト（`node:test` と jsdom） |
| `scripts/build.js` | 圧縮・コピー・CDN の SRI の書き換え |

## 変更の流れ

1. `printfit.js` を直す
2. `npm test` でテストを通す。動きを変えた場合は `test/printfit.test.js` にテストを足す
3. `npm run build` で作成物を作り直す（CI の `npm run check` は、作り直していないと失敗します）
4. 実際のブラウザで `docs/index.html` や `docs/examples/` を開き、「PDF に保存」で結果を確かめる
5. 属性や設定を増やした場合は、`README.md`・`docs/index.html`・`printfit.d.ts` も直す
6. `CHANGELOG.md` の「未公開」に追記する

jsdom はレイアウトを計算しないため、縮小（`data-printfit-fit`）や改ページの見た目はテストできません。ブラウザでの確認をお願いします。

## 書き方の約束

- 依存ライブラリは増やさない（本体は1ファイルのまま）
- 印刷の間に変えたものは、必ず `undo` に戻し方を積む
- 利用者の入力は `textContent` で扱い、HTML として解釈しない
- 属性の値を CSS に書くときは、数値などに検証してから書く
- コメント・メッセージは日本語で、短く

## 公開の手順（管理者向け）

1. `package.json` と `printfit.js`（`VERSION` と冒頭コメント）の版を上げる
2. `npm run build`（README と説明ページの CDN の版・SRI も書き換わる）
3. `CHANGELOG.md` の「未公開」を新しい版の見出しにする
4. コミットして `main` に push し、`v1.2.3` のようなタグを push する

タグを push すると、GitHub Actions がテストのあとリリースを作り、配布ファイルを添付します。
GitHub Pages は、リポジトリの Settings → Pages で「Deploy from a branch」「main / docs」を選んでください。
