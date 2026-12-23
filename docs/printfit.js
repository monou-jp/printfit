/*!
 * PrintFit v1.0.0 - Web画面を、帳票としてきれいに印刷するライブラリ
 * Copyright (c) 2026 門王 (https://monou.jp)
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 *
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * 3. Neither the name of the copyright holder nor the names of its
 *    contributors may be used to endorse or promote products derived from
 *    this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
(function (root, factory) {
    'use strict';
    var api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PrintFit = api;
})(typeof window !== 'undefined' ? window : this, function (window) {
    'use strict';

    var document = window && window.document;
    var VERSION = '1.0.0';
    var SIZES = { A3: [297, 420], A4: [210, 297], A5: [148, 210], B4: [257, 364], B5: [182, 257], HAGAKI: [100, 148] };   // B判は JIS
    var DEFAULTS = { size: 'A4', orientation: 'portrait', margin: 12, minScale: 0.5, page: true };

    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function extend(to, from) { for (var k in from) if (has(from, k) && from[k] != null) to[k] = from[k]; return to; }
    function pad(n) { return (n < 10 ? '0' : '') + n; }

    // "A4 landscape" などから用紙寸法（mm）を求める。margin は mm。1つ・2つ（上下 左右）・4つ（上 右 下 左）
    function paper(size, margin) {
        var p = String(size || 'A4').trim().split(/\s+/), name = p[0].toUpperCase(), s = SIZES[name], land = /^(landscape|横)$/i.test(p[1] || '');
        if (!s) throw new Error('PrintFit: 未対応の用紙です: ' + size);
        var m = String(margin == null ? 12 : margin).trim().split(/\s+/).map(parseFloat);
        if (m.some(isNaN) || m.length > 4) throw new Error('PrintFit: 余白は mm の数値で指定してください: ' + margin);
        m = m.length === 1 ? [m[0], m[0], m[0], m[0]] : m.length === 2 ? [m[0], m[1], m[0], m[1]] : m.length === 3 ? [m[0], m[1], m[2], m[1]] : m;
        var w = land ? s[1] : s[0], h = land ? s[0] : s[1];
        return { width: w, height: h, margin: m, innerWidth: w - m[1] - m[3], innerHeight: h - m[0] - m[2], css: w + 'mm ' + h + 'mm' };
    }
    // 行数を1枚あたりの行数で分ける。first は1枚目だけ少なくしたいとき
    function chunks(total, per, first) {
        var out = [], i = 0, n = first || per;
        while (i < total) { out.push([i, Math.min(total, i + n)]); i += n; n = per; }
        return out.length ? out : [[0, 0]];
    }
    var api = { version: VERSION, paper: paper, chunks: chunks };
    if (!document) return api;

    var cfg = extend(extend({}, DEFAULTS), window.PRINTFIT_CONFIG || {}), undo = [], active = false, target = null, pageStyle = null;
    var css = document.createElement('style');
    css.id = 'printfit-css';
    css.textContent =
        '.printfit-text{display:none}[data-printfit-only],[data-printfit-stamp]{display:none!important}@media print{' +
        '[data-printfit-hide],[data-printfit-print],.printfit-off{display:none!important}' +
        '[data-printfit-only]{display:block!important}span[data-printfit-only],[data-printfit-stamp]{display:inline!important}' +
        '[data-printfit-break=before]{break-before:page}[data-printfit-break=after]{break-after:page}[data-printfit-break=after]:last-child{break-after:auto}[data-printfit-break=avoid]{break-inside:avoid}' +
        'thead{display:table-header-group}tr,img,figure{break-inside:avoid}h1,h2,h3,h4{break-after:avoid}' +
        '.printfit-path{display:block!important;position:static!important;float:none!important;width:auto!important;max-width:none!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;overflow:visible!important;transform:none!important;box-shadow:none!important;background:none!important}' +
        '.printfit-open{height:auto!important;max-height:none!important;overflow:visible!important}' +
        'textarea.printfit-src{display:none!important}.printfit-text{display:block!important;white-space:pre-wrap;overflow-wrap:anywhere;height:auto!important;min-height:1.5em;overflow:visible!important}' +
        '[data-printfit-color]{-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        '.printfit-sheet{break-after:page}.printfit-sheet:last-child{break-after:auto}.printfit-pageno{text-align:right;font-size:.85em}}' +
        '@media screen{.printfit-pageno{display:none}}';
    document.head.insertBefore(css, document.head.firstChild);

    function all(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
    function each(root, sel, fn) { if (root.matches && root.matches(sel)) fn(root); all(root, sel).forEach(fn); }
    function addClass(el, c) { if (el.classList.contains(c)) return; el.classList.add(c); undo.push(function () { el.classList.remove(c); if (!el.getAttribute('class')) el.removeAttribute('class'); }); }
    // style 属性は、変更前の文字列をそのまま戻す
    function restoreStyle(el, css) { if (css == null) { el.setAttribute('style', ''); el.removeAttribute('style'); } else el.setAttribute('style', css); }
    function setStyle(el, prop, v) {
        var css = el.getAttribute('style');
        el.style.setProperty(prop, v, 'important');
        undo.push(function () { restoreStyle(el, css); });
    }

    // 指定範囲だけを残す。複製せず周りを隠すので、入力値やイベントはそのまま
    function isolate(el) {
        for (var n = el; n && n !== document.body; n = n.parentElement) {
            Array.prototype.forEach.call(n.parentElement.children, function (s) { if (s !== n && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(s.tagName)) addClass(s, 'printfit-off'); });
            if (n !== el) addClass(n, 'printfit-path');
        }
    }
    // textarea は表示枠に入りきらない分が印刷で切れるため、全文を出す要素に置き換える
    function textareas(root) {
        each(root, 'textarea', function (t) {
            if (t.closest('[data-printfit-hide]')) return;
            var d = document.createElement('div'), cs = window.getComputedStyle(t);
            d.className = 'printfit-text'; d.textContent = t.value;
            ['font', 'color', 'padding', 'border', 'width', 'box-sizing', 'line-height'].forEach(function (p) { d.style.setProperty(p, cs.getPropertyValue(p)); });
            t.parentNode.insertBefore(d, t.nextSibling); addClass(t, 'printfit-src');
            undo.push(function () { d.remove(); });
        });
    }
    function openUp(root) {
        each(root, 'details:not([open])', function (d) {
            if (d.hasAttribute('data-printfit-closed')) return;
            d.open = true; undo.push(function () { d.open = false; });
        });
        // 縦スクロール枠の中身も最後まで印刷する
        each(root, '*', function (e) {
            if (e.scrollHeight > e.clientHeight + 1 && e.clientHeight && /(auto|scroll)/.test(window.getComputedStyle(e).overflowY) && e.tagName !== 'TEXTAREA' && e.tagName !== 'SELECT') addClass(e, 'printfit-open');
        });
    }
    // 決まった行数ごとに表を分ける（data-printfit-rows="20"、1枚目だけ変えるなら "15,20"）
    function splitTables(root) {
        each(root, 'table[data-printfit-rows]', function (t) {
            var v = t.getAttribute('data-printfit-rows').split(',').map(Number), per = v.length > 1 ? v[1] : v[0], first = v[0];
            var body = t.tBodies[0];
            if (!body || !(per > 0) || !(first > 0)) { console.warn('PrintFit: data-printfit-rows の指定を確認してください', t); return; }
            if (t.tBodies.length > 1 || all(body, '[rowspan]').some(function (c) { return c.rowSpan > 1; })) { console.warn('PrintFit: tbody が複数ある表・縦に結合したセルがある表は分割できません', t); return; }
            var rows = Array.prototype.slice.call(body.rows), parts = chunks(rows.length, per, first), box = document.createElement('div');
            var fill = t.hasAttribute('data-printfit-fill'), no = t.hasAttribute('data-printfit-pageno'), cols = t.rows[0] ? Array.prototype.reduce.call(t.rows[0].cells, function (n, c) { return n + c.colSpan; }, 0) : 1;
            if (parts.length === 1 && !fill && !no) return;
            t.parentNode.insertBefore(box, t);
            parts.forEach(function (p, i) {
                var sheet = document.createElement('div'), c = t.cloneNode(false), b = document.createElement('tbody'), k, r, x;
                sheet.className = 'printfit-sheet'; c.removeAttribute('data-printfit-rows');
                if (i) c.removeAttribute('id');
                ['caption', 'colgroup', 'thead'].forEach(function (s) { all(t, ':scope > ' + s).forEach(function (n) { c.appendChild(n.cloneNode(true)); }); });
                b.className = body.className;
                rows.slice(p[0], p[1]).forEach(function (row) { b.appendChild(row); });       // 入力値を保つため行は複製せず移す
                if (fill) for (k = p[1] - p[0]; k < (i ? per : first); k++) { r = document.createElement('tr'); for (x = 0; x < cols; x++) { r.appendChild(document.createElement('td')).textContent = '\u00A0'; } b.appendChild(r); }
                c.appendChild(b);
                if (t.tFoot && i === parts.length - 1) c.appendChild(t.tFoot.cloneNode(true));
                sheet.appendChild(c);
                if (no) { x = document.createElement('div'); x.className = 'printfit-pageno'; x.textContent = (i + 1) + ' / ' + parts.length; sheet.appendChild(x); }
                box.appendChild(sheet);
            });
            addClass(t, 'printfit-off'); setStyle(t, 'display', 'none');
            undo.push(function () { rows.forEach(function (row) { body.appendChild(row); }); box.remove(); });
        });
    }
    // 1枚（page）または横幅（width）に収まる倍率を探す
    function fit(root, pg) {
        each(root, '[data-printfit-fit]', function (e) {
            var mode = e.getAttribute('data-printfit-fit') || 'page', px = 96 / 25.4, W = pg.innerWidth * px, H = pg.innerHeight * px - 2, lo = cfg.minScale, hi = 1, z, k;
            e.setAttribute('data-printfit-scale', '1');
            undo.push(function () { e.removeAttribute('data-printfit-scale'); });
            // 画面用の余白やスクロールバーに左右されないよう、用紙幅の枠で測る
            var hold = document.createElement('div'), mark = document.createComment('printfit');
            hold.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;width:' + W + 'px;height:auto;overflow:visible';
            e.parentNode.insertBefore(mark, e); 
            var sx = window.scrollX, sy = window.scrollY, focus = document.activeElement;
            e.parentNode.insertBefore(hold, e); hold.appendChild(e);
            function ok(s) {
                e.style.setProperty('zoom', s, 'important'); 
                return hold.scrollWidth <= W + 1 && (mode === 'width' || hold.offsetHeight <= H);
            }
            var before = e.getAttribute('style');
            if (ok(1)) z = 1;
            else { for (k = 0; k < 9; k++) { z = (lo + hi) / 2; if (ok(z)) lo = z; else hi = z; } z = Math.floor(lo * 1000) / 1000; if (!ok(z)) console.warn('PrintFit: 縮小の下限（' + cfg.minScale + '）でも収まりません', e); }
            restoreStyle(e, before);
            mark.parentNode.insertBefore(e, mark); mark.remove(); hold.remove();
            if (focus && focus !== document.activeElement && focus.focus) focus.focus({ preventScroll: true });
            window.scrollTo(sx, sy);
            if (z < 1) setStyle(e, 'zoom', String(z));
            e.setAttribute('data-printfit-scale', String(z));
        });
    }
    function stamp(root) {
        each(root, '[data-printfit-stamp]', function (e) {
            var d = new Date(), f = e.getAttribute('data-printfit-stamp') || '印刷日時: {date} {time}', old = e.textContent;
            e.textContent = f.replace('{date}', d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate())).replace('{time}', d.getHours() + ':' + pad(d.getMinutes()));
            undo.push(function () { e.textContent = old; });
        });
    }

    function pageOf(el) {
        var h = (el && el.hasAttribute('data-printfit-size') ? el : null) || (el && el.querySelector('[data-printfit-size]')) || document.querySelector('[data-printfit-size]');
        return { size: h ? h.getAttribute('data-printfit-size') : cfg.size + ' ' + cfg.orientation, margin: h && h.getAttribute('data-printfit-margin') || cfg.margin };
    }
    function prepare() {
        if (active) return;
        active = true; undo = [];
        var root = target || document.body, s = pageOf(root), pg = paper(s.size, s.margin);
        try {
            if (cfg.page) {
                pageStyle = document.createElement('style');
                pageStyle.textContent = '@page{size:' + pg.css + ';margin:' + pg.margin.map(function (m) { return m + 'mm'; }).join(' ') + '}';
                document.head.appendChild(pageStyle);
            }
            openUp(root); textareas(root); stamp(root); splitTables(root); fit(root, pg);
            if (target) isolate(target);
        } catch (e) { console.error('PrintFit:', e); }
    }
    function cleanup() {
        if (!active) return;
        while (undo.length) { try { undo.pop()(); } catch (e) { console.error('PrintFit:', e); } }
        if (pageStyle) { pageStyle.remove(); pageStyle = null; }
        active = false; target = null;
        document.dispatchEvent(new CustomEvent('printfit:done'));
    }
    function print(el) {
        target = typeof el === 'string' ? document.querySelector(el) : el || null;
        if (typeof el === 'string' && el && !target) throw new Error('PrintFit: 印刷範囲が見つかりません: ' + el);
        prepare(); window.print();              // 終わりは afterprint で受け取る
    }
    window.addEventListener('beforeprint', prepare);
    window.addEventListener('afterprint', cleanup);
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-printfit-print]');
        if (b) { e.preventDefault(); print(b.getAttribute('data-printfit-print') || null); }
    });

    extend(api, { config: cfg, print: print, prepare: function (el) { target = typeof el === 'string' ? document.querySelector(el) : el || null; prepare(); }, cleanup: cleanup });
    return api;
});
