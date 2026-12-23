# PrintFit

**Web画面を、帳票としてきれいに印刷するライブラリ**

必要な範囲だけの印刷、1枚に収める縮小、決まった行数での改ページ、見出しの繰り返しを、属性だけで指定できます。印刷が終わると画面は元に戻ります。

![10行ずつに分けた報告書（A4 3枚）](docs/img/report.png)

## こんなときに

- 画面をそのまま印刷すると、メニューやボタンまで出てしまう
- 表が途中で切れ、2枚目に見出しがない
- あと少しで1枚に収まるのに、はみ出す
- 入力欄の長い文章が、印刷すると途中で切れる

## デモ・マニュアル

[https://monou-jp.github.io/printfit/](https://monou-jp.github.io/printfit/)

手元で確認する場合は、`docs/index.html` をブラウザで開いてください。

## 特徴

- ボタンに `data-printfit-print="#範囲"` を付けるだけで、その範囲だけを印刷
- 用紙の大きさ・向き・余白を指定できる
- 1枚、または横幅に収まるように自動で縮小
- 表を決まった行数で分け、各ページに見出しとページ番号を付ける
- 足りない行を空行で埋めて、帳票の形をそろえる
- 長い入力欄やスクロール枠の中身も、切らずに最後まで印刷
- Ctrl+P での印刷にも同じ設定が効く
- 依存ライブラリなし、1ファイル（圧縮版は約9KB）

## 使い方の流れ

![使い方の流れ](docs/img/flow.svg)

## 使い方

```html
<button data-printfit-print="#report">印刷</button>

<section id="report" data-printfit-size="A4" data-printfit-margin="12">
  <table data-printfit-rows="20" data-printfit-fill data-printfit-pageno>...</table>
</section>
<script src="printfit.js" defer></script>
```

圧縮版を使う場合は、`printfit.min.js` に読み替えてください。

CDN から読み込む場合:

```html
<script src="https://cdn.jsdelivr.net/gh/monou-jp/printfit@1.0.0/printfit.min.js" defer></script>
```

## 画面の例

### 横長の表を1枚に縮小（A4 横）

![横長の表を1枚に縮小（A4 横）](docs/img/wide.png)

## 指定できる項目

| 指定 | 既定値 | 内容 |
|---|---|---|
| `data-printfit-print`（button） | なし | 印刷する範囲。空ならページ全体 |
| `data-printfit-size` | `A4 portrait` | `A3` `A4` `A5` `B4` `B5`（JIS） `hagaki` と `landscape` |
| `data-printfit-margin` | `12` | 余白（mm）。`10 15` のように上下・左右も指定できる |
| `data-printfit-fit` | なし | `page`: 1枚に収める / `width`: 横幅に収める |
| `data-printfit-rows`（table） | なし | 1枚あたりの行数。`15,20` なら1枚目15行、以降20行 |
| `data-printfit-fill`（table） | なし | 足りない行を空行で埋める |
| `data-printfit-pageno`（table） | なし | 「1 / 3」を付ける |
| `data-printfit-break` | なし | `before` / `after` / `avoid`（途中で分けない） |
| `data-printfit-hide` / `data-printfit-only` | なし | 印刷しない / 印刷のときだけ出す |
| `data-printfit-stamp` | なし | 印刷日時を入れる。`{date}` `{time}` が使える |
| `data-printfit-color` | なし | 背景色も印刷する |

## JavaScript から使う

```js
window.PRINTFIT_CONFIG = { size: 'A4', orientation: 'portrait', margin: 12, minScale: 0.5 };

PrintFit.print('#report');
document.addEventListener('printfit:done', () => { /* 画面を元に戻した後 */ });
```

`minScale` は縮小の下限です。これでも収まらないときは、下限の大きさで印刷し、コンソールに知らせます。

## 注意点

- 用紙の大きさと向きの指定は、ブラウザとプリンタの設定に左右されます。導入時に実際のプリンタで確認してください。
- 「ヘッダーとフッター」（URLや日付）は、ブラウザの印刷画面で切ってください。
- 縦に結合したセル（rowspan）がある表と、tbody が複数ある表は、行数での分割に対応していません。
- 縮小率は画面の表示をもとに計算します。印刷専用のCSSで文字の大きさを大きく変えていると、ずれることがあります。
- iPhone・iPad では、印刷画面の動きがパソコンと異なることがあります。

## 動作環境

Chrome・Edge・Firefox・Safari の最近の版を想定しています。Internet Explorer では動きません。
動作確認は Chromium で行っています。ほかのブラウザで使う場合は、公開前に確認してください。

## テスト

```
npm test
```

Node.js 18 以降で動きます。

## ライセンス

[BSD 3-Clause License](LICENSE)

制作: [門王](https://monou.jp)
