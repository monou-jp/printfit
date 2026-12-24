# 変更履歴

この形式は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) にもとづき、版の付け方は [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [未公開]

## [1.1.0] - 2026-12-24

### 追加

- `data-printfit-title`: 印刷中だけ文書名を変える（「PDF に保存」のファイル名の候補になる）
- `data-printfit-pageno` の値でページ番号の書式を指定（例: `{page} / {pages} ページ`）
- 差し込みの記号 `{yyyy}` `{mm}` `{dd}` `{hh}` `{mi}`
- 用紙 `A6` `B6` `letter` `legal` と、`100x150` のような mm での指定
- `data-printfit-keep`: スクロール枠を広げずに印刷する
- `PrintFit.configure()` `PrintFit.isActive()` `PrintFit.format()` `PrintFit.sizes`
- イベント `printfit:before` `printfit:ready`。`printfit:done` の `detail.target`
- Content-Security-Policy の nonce への対応（script タグの nonce、または設定 `nonce`）
- TypeScript の型定義 `printfit.d.ts`
- サンプル（`docs/examples/`）、jsdom を使ったテスト、GitHub Actions（テスト・リリース）

### 修正

- 表そのもの（`data-printfit-rows` を付けた table）を印刷範囲にすると、何も印刷されなかった
- textarea を全文にした要素が、画面の幅のままになり、用紙からはみ出すことがあった
- 画面で隠している textarea が、印刷では出てしまった
- `data-printfit-stamp` の記号が、2つ目以降は置き換わらなかった。印刷後に子要素が消えていた
- `data-printfit-only` を tr や li に付けると、印刷で表示が崩れた（`display:block` にしていた）
- 分けた表の複製に `id` が残り、同じ `id` が2つになっていた
- 余白に負の値や、用紙より大きい値を指定できた。誤った用紙の指定で印刷の準備が止まった
- `data-printfit-rows` に小数を指定すると、行の分け方がおかしくなった
- 2回読み込むと、イベントが二重に登録された
- `aria-disabled="true"` のボタンでも印刷できた
- CSP で style 属性の書き込みを止めている場合に、元に戻せないことがあった

## [1.0.0] - 2026-12-23

- 最初の公開

[未公開]: https://github.com/monou-jp/printfit/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/monou-jp/printfit/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/monou-jp/printfit/releases/tag/v1.0.0
