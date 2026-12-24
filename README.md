# PrintFit

[![test](https://github.com/monou-jp/printfit/actions/workflows/test.yml/badge.svg)](https://github.com/monou-jp/printfit/actions/workflows/test.yml)
[![License: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)

**Web画面を、帳票としてきれいに印刷するライブラリ**

必要な範囲だけの印刷、1枚に収める縮小、決まった行数での改ページ、見出しの繰り返しを、HTML の属性だけで指定できます。印刷が終わると画面は元に戻ります。依存ライブラリなし・1ファイル（約5KB・gzip）。

**デモ・説明ページ: https://monou-jp.github.io/printfit/**

![同じ画面を、そのまま印刷した場合と PrintFit で印刷した場合](docs/img/before-after.png)

> *English summary:* PrintFit is a dependency-free JavaScript library that turns web pages into clean printed business forms using only `data-printfit-*` attributes: print just a region, pick paper size/margins, shrink to fit one page, split tables every N rows with repeated headers, blank-row filling and page numbers, and restore the page afterwards.

## 目次

- [こんなときに](#こんなときに)
- [できること](#できること)
- [すぐに試す](#すぐに試す)
- [導入のしかた](#導入のしかた)
- [使い方](#使い方)
- [属性の一覧](#属性の一覧)
- [JavaScript から使う](#javascript-から使う)
- [セキュリティ](#セキュリティ)
- [注意点・動作環境](#注意点動作環境)
- [開発](#開発)
- [ライセンス](#ライセンス)

## こんなときに

- 画面をそのまま印刷すると、メニューやボタンまで出てしまう
- スクロール枠の中の表が途中で切れ、2枚目に見出しがない
- あと少しで1枚に収まるのに、はみ出す
- 入力欄の長い文章が、印刷すると途中で切れる
- 「PDF に保存」したときのファイル名を、帳票ごとに決めたい

## できること

- ボタンに `data-printfit-print="#範囲"` を付けるだけで、その範囲だけを印刷
- 用紙の大きさ・向き・余白を指定（A3〜A6、B4〜B6、はがき、Letter、Legal、任意の mm）
- 1枚、または横幅に収まるように自動で縮小
- 表を決まった行数で分け、各ページに見出しとページ番号を付ける
- 足りない行を空行で埋めて、帳票の形をそろえる
- 長い入力欄・スクロール枠・閉じた details の中身も、切らずに最後まで印刷
- 印刷日時の差し込み、PDF 保存時のファイル名（文書名）の指定
- Ctrl+P での印刷にも同じ設定が効く
- 厳しい Content-Security-Policy（nonce）でも動く
- TypeScript の型定義つき

## すぐに試す

```sh
git clone https://github.com/monou-jp/printfit.git
cd printfit
```

`docs/index.html` をブラウザで開くと、デモを試せます。サンプル（`docs/examples/`）は CSP の関係で、簡易サーバーから開いてください。

```sh
npx http-server docs -p 8080      # または: python -m http.server 8080 -d docs
# http://localhost:8080/examples/admin.html
```

| サンプル | 内容 |
|---|---|
| [業務システムの一覧画面](https://monou-jp.github.io/printfit/examples/admin.html) | メニュー付きの画面から範囲だけを A4 に。1枚目12行・以降15行、印刷時だけ出る欄 |
| [見積書（CSP あり）](https://monou-jp.github.io/printfit/examples/quote.html) | nonce を使う CSP の下で動く例。背景色の印刷、PDF のファイル名 |

## 導入のしかた

### 1. ファイルを置く（おすすめ）

[printfit.min.js](printfit.min.js) をダウンロードしてサイトに置き、読み込みます。

```html
<script src="printfit.min.js" defer></script>
```

### 2. CDN から読み込む

```html
<script src="https://cdn.jsdelivr.net/gh/monou-jp/printfit@1.1.0/printfit.min.js" integrity="sha384-qbiZJJNxZTuximXxxo7fItu3mpwUBwUcLiOMQGWJUug6w7WSSLgS9WJmrxbuFKYH" crossorigin="anonymous" defer></script>
```

`integrity` を付けると、配信元のファイルが書き換えられても読み込まれません。業務システムや外部に接続できない環境では、ファイルを置く方法を使ってください。

### 3. npm で入れる

```sh
npm install github:monou-jp/printfit#v1.1.0
```

```js
import PrintFit from 'printfit';   // 読み込むだけで属性が効く。window.PrintFit も使える
```

## 使い方

```html
<button data-printfit-print="#report">印刷</button>

<section id="report" data-printfit-size="A4" data-printfit-margin="12"
         data-printfit-title="点検記録_{yyyy}{mm}{dd}">
  <h1>点検記録 <small data-printfit-stamp></small></h1>
  <table data-printfit-rows="20" data-printfit-fill data-printfit-pageno>
    <thead><tr><th>番号</th><th>設備</th><th>結果</th></tr></thead>
    <tbody>...</tbody>
  </table>
</section>

<script src="printfit.min.js" defer></script>
```

![10行ずつに分けた報告書（A4 3枚）](docs/img/report.png)

横に長い表を1枚に収める場合:

```html
<section id="wide" data-printfit-size="A4 landscape" data-printfit-margin="10">
  <table data-printfit-fit="page">...</table>
</section>
```

![横長の表を1枚に縮小（A4 横）](docs/img/wide.png)

## 属性の一覧

| 属性 | 付ける場所 | 内容 |
|---|---|---|
| `data-printfit-print` | ボタン | 押すと、値に書いた範囲（CSS セレクタ）だけを印刷。空ならページ全体 |
| `data-printfit-size` | 範囲 | `A3` `A4` `A5` `A6` `B4` `B5` `B6`（JIS） `hagaki` `letter` `legal` または `100x150`（mm）。後ろに `landscape` を付けると横。既定 `A4 portrait` |
| `data-printfit-margin` | 範囲 | 余白（mm）。`12` / `10 15`（上下 左右） / `10 15 20 15`（上 右 下 左）。既定 `12` |
| `data-printfit-title` | 範囲 | 印刷中だけ文書名を変える（PDF 保存時のファイル名の候補）。例: `見積書_{yyyy}{mm}{dd}` |
| `data-printfit-fit` | 任意 | `page`: 1枚に収める / `width`: 横幅に収める |
| `data-printfit-rows` | table | 1枚あたりの行数。`15,20` なら1枚目15行、以降20行 |
| `data-printfit-fill` | table | 足りない行を空行で埋める |
| `data-printfit-pageno` | table | ページ番号を付ける。値で書式を指定できる（既定 `{page} / {pages}`） |
| `data-printfit-break` | 任意 | `before` / `after` / `avoid`（途中で分けない） |
| `data-printfit-hide` | 任意 | 印刷しない |
| `data-printfit-only` | 任意 | 印刷のときだけ出す |
| `data-printfit-stamp` | 任意 | 印刷日時を入れる（印刷のときだけ出る）。既定 `印刷日時: {date} {time}` |
| `data-printfit-color` | 任意 | 中の背景色も印刷する |
| `data-printfit-closed` | details | 閉じたまま印刷する |
| `data-printfit-keep` | スクロール枠 | 枠を広げずに印刷する |

差し込みに使える記号: `{date}`（2026/12/24） `{time}`（9:05） `{yyyy}` `{mm}` `{dd}` `{hh}` `{mi}`、ページ番号では `{page}` `{pages}`、文書名では `{title}`（元の文書名）。

## JavaScript から使う

```js
// 既定の設定（読み込む前に置く）。属性があれば、そちらが優先
window.PRINTFIT_CONFIG = { size: 'A4', orientation: 'portrait', margin: 12, minScale: 0.5 };

PrintFit.print('#report');              // 範囲を印刷（要素を渡してもよい）
PrintFit.configure({ minScale: 0.6 });  // 読み込んだ後に設定を変える
PrintFit.prepare('#report');            // 準備だけ（Puppeteer などで PDF を作るとき）
PrintFit.cleanup();                     // 元に戻す

document.addEventListener('printfit:before', (e) => { /* 準備の前 e.detail.target / e.detail.paper */ });
document.addEventListener('printfit:ready',  (e) => { /* 準備ができた */ });
document.addEventListener('printfit:done',   (e) => { /* 画面を元に戻した後 */ });
```

| 設定 | 既定値 | 内容 |
|---|---|---|
| `size` / `orientation` / `margin` | `A4` / `portrait` / `12` | 属性がないときの用紙・向き・余白 |
| `minScale` | `0.5` | 縮小の下限。これでも収まらないときは下限の大きさで印刷し、コンソールに知らせる |
| `page` | `true` | `false` にすると `@page`（用紙と余白）を出力しない |
| `nonce` | script タグの nonce | CSP の nonce |

### サーバー側で PDF を作る（Puppeteer の例）

```js
await page.goto(url, { waitUntil: 'networkidle0' });
await page.evaluate(() => PrintFit.prepare('#report'));
await page.pdf({ path: 'report.pdf', preferCSSPageSize: true });
await page.evaluate(() => PrintFit.cleanup());
```

## セキュリティ

- 画面の文字は `textContent` で扱い、HTML として解釈しません。
- 用紙と余白は数値として検証してから CSS に書くため、属性の値から任意の CSS を差し込めません。
- 外部への通信、Cookie・ストレージの読み書きはしません。
- CSP で `style-src 'nonce-…'` を使う場合は、script タグに `nonce` を付けてください。PrintFit が作る `<style>` にも同じ nonce を付けます。

脆弱性の報告は [SECURITY.md](SECURITY.md) を参照してください。

## 注意点・動作環境

- 用紙の大きさと向きの指定は、ブラウザとプリンタの設定に左右されます。導入時に実際のプリンタで確認してください。
- 「ヘッダーとフッター」（URLや日付）は、ブラウザの印刷画面で切ってください。
- 縦に結合したセル（rowspan）がある表と、tbody が複数ある表は、行数での分割に対応していません。
- 縮小率は画面の表示をもとに計算します。印刷専用の CSS で文字の大きさを大きく変えていると、ずれることがあります。
- 縮小する要素は、測るために一時的に別の場所へ移します。中に iframe があると読み込み直されることがあります。
- iPhone・iPad では、印刷画面の動きがパソコンと異なることがあります。

Chrome・Edge・Firefox（126 以降）・Safari の最近の版を想定しています。Internet Explorer では動きません。動作確認は Chromium で行っています。

## 開発

```sh
npm install
npm test          # テスト（Node.js 22.22 以降、jsdom を使う）
npm run build     # printfit.min.js を作り、docs/ へ写し、CDN の版と SRI を書き換える
npm run check     # 作成物が最新か確かめる（CI で実行）
```

| ファイル | 内容 |
|---|---|
| `printfit.js` | 本体（ここを編集する） |
| `printfit.min.js` | 圧縮版（`npm run build` で作る） |
| `printfit.d.ts` | TypeScript の型定義 |
| `docs/` | GitHub Pages（説明ページ・サンプル）。`docs/printfit*.js` は build で写したもの |
| `test/` | テスト |
| `scripts/build.js` | 圧縮・コピーの処理 |

詳しくは [CONTRIBUTING.md](CONTRIBUTING.md)、変更履歴は [CHANGELOG.md](CHANGELOG.md) を参照してください。

## ライセンス

[BSD 3-Clause License](LICENSE) © 門王 (https://monou.jp)

説明ページの写真は [Unsplash](https://unsplash.com/) のものを [Unsplash License](https://unsplash.com/license) で使用しています。
