'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { paper, chunks, format, version } = require('../printfit.js');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'printfit.js'), 'utf8');

test('版が package.json とそろっている', () => {
    assert.equal(version, require('../package.json').version);
});

test('用紙と余白', () => {
    assert.equal(paper('A4').css, '210mm 297mm');
    const p = paper('a4 landscape', '10 15');
    assert.deepEqual([p.innerWidth, p.innerHeight], [267, 190]);
    assert.equal(paper('B5 横').width, 257);
    assert.equal(paper('A4 portrait').width, 210);
    assert.deepEqual(paper('A4', '5 10 15').margin, [5, 10, 15, 10]);
    assert.deepEqual(paper('A4', '1 2 3 4').margin, [1, 2, 3, 4]);
    assert.deepEqual(paper('A4', '10mm').margin, [10, 10, 10, 10]);
    assert.equal(paper('letter').css, '215.9mm 279.4mm');
    assert.equal(paper('100x150').css, '100mm 150mm');
    assert.equal(paper('100x150 landscape').css, '150mm 100mm');
    assert.throws(() => paper('A9'));
    assert.throws(() => paper('A4', 'x'));
    assert.throws(() => paper('A4', '-5'));
    assert.throws(() => paper('A4', '110'));
    assert.throws(() => paper('A4', '1 2 3 4 5'));
    assert.throws(() => paper('A4 sideways'));
});

test('CSS に入る値は数値だけになる', () => {
    assert.throws(() => paper('A4', '10;}body{display:none'));
    assert.throws(() => paper('A4;}body{x:y}'));
});

test('表の分割', () => {
    assert.deepEqual(chunks(45, 20), [[0, 20], [20, 40], [40, 45]]);
    assert.deepEqual(chunks(40, 20, 15), [[0, 15], [15, 35], [35, 40]]);
    assert.deepEqual(chunks(0, 20), [[0, 0]]);
    assert.deepEqual(chunks(5, 2.7), [[0, 2], [2, 4], [4, 5]]);
    assert.throws(() => chunks(10, 0));
    assert.throws(() => chunks(10, NaN));
});

test('差し込み', () => {
    const d = new Date(2026, 0, 5, 9, 7);
    assert.equal(format('{date} {time}', d), '2026/01/05 9:07');
    assert.equal(format('{date}-{date}', d), '2026/01/05-2026/01/05');
    assert.equal(format('{yyyy}{mm}{dd}_{hh}{mi}', d), '20260105_0907');
    assert.equal(format('{page} / {pages}', d, { page: 2, pages: 3 }), '2 / 3');
    assert.equal(format('{unknown}', d), '{unknown}');
});

// ---- ブラウザでの動き（jsdom） ----
function dom(html, opts) {
    const { JSDOM } = require('jsdom');
    const j = new JSDOM('<!DOCTYPE html><html><head></head><body>' + html + '</body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
    const w = j.window;
    w.print = () => { w.printed = (w.printed || 0) + 1; };
    // jsdom はレイアウトを持たないので、要素は見えているものとして扱う
    if (!opts || !opts.hidden) w.HTMLElement.prototype.getClientRects = function () { return [{}]; };
    if (opts && opts.config) w.PRINTFIT_CONFIG = opts.config;
    w.eval(SRC);
    return w;
}

test('2回読み込んでも二重に登録しない', () => {
    const w = dom('');
    const first = w.PrintFit;
    w.eval(SRC);
    assert.equal(w.PrintFit, first);
    assert.equal(w.document.querySelectorAll('#printfit-css').length, 1);
});

test('範囲の外を隠し、終わると元に戻す', () => {
    const w = dom('<nav id="menu">menu</nav><main><aside id="side">x</aside><section id="report">r</section></main>');
    const d = w.document, html = d.body.innerHTML;
    let done = null;
    d.addEventListener('printfit:done', (e) => { done = e.detail; });
    w.PrintFit.prepare('#report');
    assert.ok(d.getElementById('menu').classList.contains('printfit-off'));
    assert.ok(d.getElementById('side').classList.contains('printfit-off'));
    assert.ok(d.querySelector('main').classList.contains('printfit-path'));
    assert.ok(!d.getElementById('report').classList.contains('printfit-off'));
    assert.ok(d.head.textContent.includes('@page{size:210mm 297mm;margin:12mm 12mm 12mm 12mm}'));
    w.PrintFit.cleanup();
    assert.equal(d.body.innerHTML, html);
    assert.equal(done.target.id, 'report');
    assert.ok(!d.head.textContent.includes('@page'));
});

test('ボタンで印刷する', () => {
    const w = dom('<button id="b" data-printfit-print="#r">p</button><div id="r"></div><button id="x" disabled data-printfit-print="#r">p</button>');
    w.document.getElementById('b').click();
    assert.equal(w.printed, 1);
    assert.ok(w.PrintFit.isActive());
    w.dispatchEvent(new w.Event('afterprint'));
    assert.ok(!w.PrintFit.isActive());
    w.document.getElementById('x').click();
    assert.equal(w.printed, 1);
});

test('見つからない範囲はエラー', () => {
    const w = dom('');
    assert.throws(() => w.PrintFit.print('#none'), /見つかりません/);
    assert.ok(!w.PrintFit.isActive());
});

function rowsTable(n, attrs) {
    let r = '';
    for (let i = 1; i <= n; i++) r += `<tr><td>${i}</td><td><input value="v${i}"></td></tr>`;
    return `<table id="t" ${attrs}><caption>c</caption><thead><tr><th>No</th><th>値</th></tr></thead><tbody class="b">${r}</tbody><tfoot><tr><td colspan="2">計</td></tr></tfoot></table>`;
}

test('表を行数で分け、空行とページ番号を付ける', () => {
    const w = dom('<div id="r">' + rowsTable(25, 'data-printfit-rows="10" data-printfit-fill data-printfit-pageno') + '</div>');
    const d = w.document;
    d.querySelector('input').value = 'edited';
    const html = d.body.innerHTML;
    w.PrintFit.prepare();
    const sheets = d.querySelectorAll('.printfit-sheet');
    assert.equal(sheets.length, 3);
    sheets.forEach((s) => {
        assert.equal(s.querySelectorAll('thead').length, 1);
        assert.equal(s.querySelectorAll('caption').length, 1);
        assert.equal(s.querySelectorAll('tbody tr').length, 10);
        assert.ok(!s.querySelector('table').id, '複製した表に id を付けない');
    });
    assert.equal(sheets[2].querySelectorAll('tr.printfit-blank').length, 5);
    assert.equal(sheets[2].querySelectorAll('tfoot').length, 1);
    assert.equal(sheets[0].querySelectorAll('tfoot').length, 0);
    assert.equal(sheets[1].querySelector('.printfit-pageno').textContent, '2 / 3');
    assert.equal(sheets[0].querySelector('input').value, 'edited', '入力値を保つ');
    assert.equal(d.getElementById('t').style.display, 'none');
    w.PrintFit.cleanup();
    assert.equal(d.body.innerHTML, html);
    assert.equal(d.querySelector('input').value, 'edited');
});

test('1枚目だけ行数を変え、ページ番号の書式を変える', () => {
    const w = dom(rowsTable(12, 'data-printfit-rows="3,5" data-printfit-pageno="{page}ページ（全{pages}）"'));
    w.PrintFit.prepare();
    const sheets = w.document.querySelectorAll('.printfit-sheet');
    assert.deepEqual(Array.from(sheets, (s) => s.querySelectorAll('tbody tr').length), [3, 5, 4]);
    assert.equal(sheets[0].querySelector('.printfit-pageno').textContent, '1ページ（全3）');
    w.PrintFit.cleanup();
});

test('表そのものを印刷範囲にしても、分けた表が隠れない', () => {
    const w = dom('<p id="p">x</p>' + rowsTable(5, 'data-printfit-rows="2"'));
    const d = w.document;
    w.PrintFit.prepare('#t');
    const box = d.querySelector('.printfit-sheets');
    assert.ok(box);
    assert.ok(!box.classList.contains('printfit-off'));
    assert.ok(d.getElementById('p').classList.contains('printfit-off'));
    w.PrintFit.cleanup();
});

test('分けられない表はそのまま', () => {
    const w = dom('<table data-printfit-rows="2"><tbody><tr><td rowspan="2">a</td></tr><tr></tr></tbody></table><table data-printfit-rows="x"><tbody><tr><td>1</td></tr></tbody></table>');
    const warn = console.warn; let n = 0; console.warn = () => { n++; };
    try { w.PrintFit.prepare(); } finally { console.warn = warn; }
    assert.equal(w.document.querySelectorAll('.printfit-sheet').length, 0);
    assert.equal(n, 2);
    w.PrintFit.cleanup();
});

test('textarea の全文を出し、隠れているものは置き換えない', () => {
    const w = dom('<textarea id="a">1\n2\n3</textarea><div style="display:none"><textarea id="h">hidden</textarea></div>');
    w.HTMLElement.prototype.getClientRects = function () { return this.closest('[style*="none"]') ? [] : [{}]; };
    const d = w.document;
    w.PrintFit.prepare();
    const t = d.querySelectorAll('.printfit-text');
    assert.equal(t.length, 1);
    assert.equal(t[0].textContent, '1\n2\n3');
    w.PrintFit.cleanup();
    assert.equal(d.querySelectorAll('.printfit-text').length, 0);
});

test('印刷日時は子要素ごと元に戻る', () => {
    const w = dom('<p id="s" data-printfit-stamp="{date}／{date}"><b>画面用</b></p>');
    const d = w.document;
    w.PrintFit.prepare();
    assert.match(d.getElementById('s').textContent, /^\d{4}\/\d\d\/\d\d／\d{4}\/\d\d\/\d\d$/);
    w.PrintFit.cleanup();
    assert.equal(d.getElementById('s').innerHTML, '<b>画面用</b>');
});

test('印刷中だけ文書名を変える（PDF のファイル名）', () => {
    const w = dom('<section id="r" data-printfit-title="見積書_{yyyy}{mm}{dd}"></section>');
    const d = w.document;
    d.title = '画面';
    w.PrintFit.prepare('#r');
    assert.match(d.title, /^見積書_\d{8}$/);
    w.PrintFit.cleanup();
    assert.equal(d.title, '画面');
});

test('閉じた details を開き、戻す', () => {
    const w = dom('<details id="a"><summary>s</summary>x</details><details id="b" data-printfit-closed><summary>s</summary>y</details>');
    const d = w.document;
    w.PrintFit.prepare();
    assert.ok(d.getElementById('a').open);
    assert.ok(!d.getElementById('b').open);
    w.PrintFit.cleanup();
    assert.ok(!d.getElementById('a').open);
});

test('用紙は範囲の属性、なければ設定から', () => {
    const w = dom('<section id="r" data-printfit-size="A5 landscape" data-printfit-margin="8"></section><section id="q"></section>', { config: { size: 'B5', margin: 5 } });
    const d = w.document;
    let pg = null;
    d.addEventListener('printfit:before', (e) => { pg = e.detail.paper; });
    w.PrintFit.prepare('#r');
    assert.equal(pg.css, '210mm 148mm');
    assert.deepEqual(Array.from(pg.margin), [8, 8, 8, 8]);
    w.PrintFit.cleanup();
    d.getElementById('r').remove();
    w.PrintFit.prepare('#q');
    assert.equal(pg.css, '182mm 257mm');
    w.PrintFit.cleanup();
});

test('誤った用紙の指定では既定の用紙で続ける', () => {
    const w = dom('<section id="r" data-printfit-size="Z9"></section>');
    const err = console.error; let n = 0; console.error = () => { n++; };
    try { w.PrintFit.prepare('#r'); } finally { console.error = err; }
    assert.ok(w.document.head.textContent.includes('@page{size:210mm 297mm'));
    assert.equal(n, 1);
    w.PrintFit.cleanup();
});

test('CSP の nonce を style に付ける', () => {
    const w = dom('', { config: { nonce: 'abc123' } });
    assert.equal(w.document.getElementById('printfit-css').getAttribute('nonce'), 'abc123');
    w.PrintFit.prepare();
    assert.equal(w.document.head.lastElementChild.getAttribute('nonce'), 'abc123');
    w.PrintFit.cleanup();
});

test('style 属性は元の文字列どおりに戻す', () => {
    const w = dom(rowsTable(3, 'data-printfit-rows="1" style="color: red;"'));
    const d = w.document;
    w.PrintFit.prepare();
    w.PrintFit.cleanup();
    assert.equal(d.getElementById('t').getAttribute('style'), 'color: red;');
});

test('configure で設定を変える', () => {
    const w = dom('<div id="r"></div>');
    w.PrintFit.configure({ size: 'A3', orientation: 'landscape', margin: '0' });
    w.PrintFit.prepare('#r');
    assert.ok(w.document.head.textContent.includes('@page{size:420mm 297mm;margin:0mm 0mm 0mm 0mm}'));
    w.PrintFit.cleanup();
    w.PrintFit.configure({ page: false });
    w.PrintFit.prepare('#r');
    assert.ok(!w.document.head.textContent.includes('@page'));
    w.PrintFit.cleanup();
});
