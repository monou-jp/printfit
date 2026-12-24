/*!
 * PrintFit v1.1.0 - Web画面を、帳票としてきれいに印刷するライブラリ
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
    if (root && root.document) root.PrintFit = api;       // バンドラー経由で読み込んでも window.PrintFit を使えるように
})(typeof window !== 'undefined' ? window : this, function (window) {
    'use strict';

    // 2回読み込まれても、イベントやスタイルを二重に登録しない
    if (window && window.PrintFit && window.PrintFit.config) return window.PrintFit;

    var document = window && window.document;
    var VERSION = '1.1.0';
    // 用紙の寸法（mm, 縦向き）。B判は JIS
    var SIZES = {
        A3: [297, 420], A4: [210, 297], A5: [148, 210], A6: [105, 148],
        B4: [257, 364], B5: [182, 257], B6: [128, 182],
        HAGAKI: [100, 148], LETTER: [215.9, 279.4], LEGAL: [215.9, 355.6]
    };
    var DEFAULTS = { size: 'A4', orientation: 'portrait', margin: 12, minScale: 0.5, page: true, nonce: null };

    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    function extend(to, from) { for (var k in from) if (has(from, k) && from[k] != null) to[k] = from[k]; return to; }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function round(n) { return Math.round(n * 100) / 100; }

    // "A4 landscape" "B5 横" "100x150" などから用紙寸法（mm）を求める
    // margin は mm。1つ・2つ（上下 左右）・3つ（上 左右 下）・4つ（上 右 下 左）
    function paper(size, margin) {
        var p = String(size || 'A4').trim().split(/\s+/), name = p[0].toUpperCase(), s = SIZES[name];
        var land = /^(landscape|横)$/i.test(p[1] || ''), custom = /^(\d+(?:\.\d+)?)(?:MM)?[X×*](\d+(?:\.\d+)?)(?:MM)?$/.exec(name);
        if (!s && custom) s = [parseFloat(custom[1]), parseFloat(custom[2])];
        if (!s || !(s[0] > 0) || !(s[1] > 0)) throw new Error('PrintFit: 未対応の用紙です: ' + size);
        if (p[1] && !land && !/^(portrait|縦)$/i.test(p[1])) throw new Error('PrintFit: 向きは portrait / landscape で指定してください: ' + size);
        var m = String(margin == null || margin === '' ? DEFAULTS.margin : margin).trim().replace(/mm/gi, '').split(/\s+/).map(Number);
        if (!m.length || m.length > 4 || m.some(function (v) { return !isFinite(v) || v < 0; })) throw new Error('PrintFit: 余白は 0 以上の mm の数値で指定してください: ' + margin);
        m = m.length === 1 ? [m[0], m[0], m[0], m[0]] : m.length === 2 ? [m[0], m[1], m[0], m[1]] : m.length === 3 ? [m[0], m[1], m[2], m[1]] : m;
        var w = land ? s[1] : s[0], h = land ? s[0] : s[1], iw = round(w - m[1] - m[3]), ih = round(h - m[0] - m[2]);
        if (iw <= 0 || ih <= 0) throw new Error('PrintFit: 余白が用紙より大きくなっています: ' + margin);
        return { width: w, height: h, margin: m, innerWidth: iw, innerHeight: ih, css: w + 'mm ' + h + 'mm' };
    }
    // 行数を1枚あたりの行数で分ける。first は1枚目だけ行数を変えたいとき
    function chunks(total, per, first) {
        per = Math.floor(per); first = first == null ? per : Math.floor(first);
        if (!(per >= 1) || !(first >= 1)) throw new Error('PrintFit: 1枚あたりの行数は 1 以上の整数で指定してください');
        var out = [], i = 0, n = first;
        while (i < total) { out.push([i, Math.min(total, i + n)]); i += n; n = per; }
        return out.length ? out : [[0, 0]];
    }
    // {date} {time} {page} {pages} などの差し込み。同じ記号が何度出てきても置き換える
    function format(f, d, extra) {
        var v = extend({
            date: d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()),
            time: d.getHours() + ':' + pad(d.getMinutes()),
            yyyy: String(d.getFullYear()), mm: pad(d.getMonth() + 1), dd: pad(d.getDate()),
            hh: pad(d.getHours()), mi: pad(d.getMinutes())
        }, extra || {});
        return String(f).replace(/\{(\w+)\}/g, function (all, k) { return has(v, k) ? String(v[k]) : all; });
    }
    var api = { version: VERSION, paper: paper, chunks: chunks, format: format, sizes: Object.keys(SIZES) };
    if (!document) return api;

    var script = document.currentScript;
    var cfg = extend(extend({}, DEFAULTS), window.PRINTFIT_CONFIG || {});
    if (!cfg.nonce && script) cfg.nonce = script.nonce || script.getAttribute('nonce') || null;   // CSP（style-src 'nonce-…'）向け
    var undo = [], active = false, target = null, pageStyle = null;

    function styleTag(text, id) {
        var s = document.createElement('style');
        if (id) s.id = id;
        if (cfg.nonce) s.setAttribute('nonce', cfg.nonce);
        s.textContent = text;
        return s;
    }
    // 画面では出さないもの・印刷のときだけ当てるもの。印刷用に見せる要素は、作者の display 指定をそのまま使う
    var css = styleTag(
        '@media not print{[data-printfit-only],[data-printfit-stamp],.printfit-text,.printfit-pageno{display:none!important}}' +
        '@media print{' +
        '[data-printfit-hide],[data-printfit-print],.printfit-off{display:none!important}' +
        '[data-printfit-break=before]{break-before:page}[data-printfit-break=after]{break-after:page}[data-printfit-break=after]:last-child{break-after:auto}[data-printfit-break=avoid]{break-inside:avoid}' +
        'thead{display:table-header-group}tfoot{display:table-footer-group}tr,img,figure{break-inside:avoid}h1,h2,h3,h4{break-after:avoid}' +
        '.printfit-path{display:block!important;position:static!important;float:none!important;width:auto!important;max-width:none!important;height:auto!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;overflow:visible!important;transform:none!important;box-shadow:none!important;background:none!important}' +
        '.printfit-open{height:auto!important;max-height:none!important;overflow:visible!important}' +
        'textarea.printfit-src{display:none!important}.printfit-text{display:block;white-space:pre-wrap;overflow-wrap:anywhere;height:auto!important;min-height:1.5em;overflow:visible!important}' +
        '[data-printfit-color],[data-printfit-color] *{-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        '.printfit-sheet{break-after:page}.printfit-sheet:last-child{break-after:auto}.printfit-pageno{display:block;text-align:right;font-size:.85em}}',
        'printfit-css');
    document.head.insertBefore(css, document.head.firstChild);

    function all(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
    function each(root, sel, fn) { if (root.matches && root.matches(sel)) fn(root); all(root, sel).forEach(fn); }
    function find(el) {
        if (typeof el !== 'string') return el || null;
        var t = document.querySelector(el);
        if (!t) throw new Error('PrintFit: 印刷範囲が見つかりません: ' + el);
        return t;
    }
    function emit(name, detail) {
        var ev;
        try { ev = new window.CustomEvent(name, { detail: detail }); }
        catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent(name, false, false, detail); }
        document.dispatchEvent(ev);
    }
    function addClass(el, c) { if (el.classList.contains(c)) return; el.classList.add(c); undo.push(function () { el.classList.remove(c); if (!el.getAttribute('class')) el.removeAttribute('class'); }); }
    // style 属性は変更前の内容に戻す。CSP で style 属性の書き込みが止められていても動くよう、CSSOM を使う
    // Chrome は CSSOM の変更を属性へ遅れて書き戻すため、一度読んでから消す（読まないと style="" が残る）
    function restoreStyle(el, before) { el.style.cssText = before || ''; if (before == null) { el.getAttribute('style'); el.removeAttribute('style'); } }
    function setStyle(el, prop, v) {
        var before = el.getAttribute('style');
        el.style.setProperty(prop, v, 'important');
        undo.push(function () { restoreStyle(el, before); });
    }
    function visible(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }

    // 指定範囲だけを残す。複製せず周りを隠すので、入力値やイベントはそのまま
    function isolate(el) {
        if (!document.body.contains(el) || el === document.body) return;
        for (var n = el; n && n !== document.body; n = n.parentElement) {
            Array.prototype.forEach.call(n.parentElement.children, function (s) { if (s !== n && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(s.tagName)) addClass(s, 'printfit-off'); });
            if (n !== el) addClass(n, 'printfit-path');
        }
    }
    // textarea は表示枠に入りきらない分が印刷で切れるため、全文を出す要素に置き換える
    function textareas(root) {
        each(root, 'textarea', function (t) {
            if (t.closest('[data-printfit-hide]') || !visible(t)) return;     // 画面で隠しているものは印刷にも出さない
            var d = document.createElement('div'), cs = window.getComputedStyle(t);
            d.className = 'printfit-text'; d.textContent = t.value;
            ['font', 'color', 'padding', 'border', 'width', 'box-sizing', 'line-height', 'text-align', 'background-color'].forEach(function (p) { d.style.setProperty(p, cs.getPropertyValue(p)); });
            d.style.setProperty('max-width', '100%');      // 画面の幅（px）のままだと、用紙からはみ出すことがある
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
            if (e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.hasAttribute('data-printfit-keep')) return;
            if (e.scrollHeight > e.clientHeight + 1 && e.clientHeight && /(auto|scroll)/.test(window.getComputedStyle(e).overflowY)) addClass(e, 'printfit-open');
        });
    }
    // 決まった行数ごとに表を分ける（data-printfit-rows="20"、1枚目だけ変えるなら "15,20"）
    function splitTables(root) {
        each(root, 'table[data-printfit-rows]', function (t) {
            var v = t.getAttribute('data-printfit-rows').split(',').map(Number), per = v.length > 1 ? v[1] : v[0], first = v[0];
            var body = t.tBodies[0];
            if (!body || !(per >= 1) || !(first >= 1) || v.length > 2) { console.warn('PrintFit: data-printfit-rows の指定を確認してください', t); return; }
            if (t.tBodies.length > 1 || all(body, '[rowspan]').some(function (c) { return c.rowSpan > 1; })) { console.warn('PrintFit: tbody が複数ある表・縦に結合したセルがある表は分割できません', t); return; }
            var rows = Array.prototype.slice.call(body.rows), parts = chunks(rows.length, per, first), box = document.createElement('div');
            var fill = t.hasAttribute('data-printfit-fill'), no = t.hasAttribute('data-printfit-pageno');
            var label = t.getAttribute('data-printfit-pageno') || '{page} / {pages}';
            var ref = body.rows[0] || t.rows[0], cols = ref ? Array.prototype.reduce.call(ref.cells, function (n, c) { return n + c.colSpan; }, 0) : 1;
            if (parts.length === 1 && !fill && !no) return;
            per = Math.floor(per); first = Math.floor(first);
            box.className = 'printfit-sheets';
            t.parentNode.insertBefore(box, t);
            parts.forEach(function (p, i) {
                var sheet = document.createElement('div'), c = t.cloneNode(false), b = document.createElement('tbody'), k, r, x;
                sheet.className = 'printfit-sheet';
                ['data-printfit-rows', 'data-printfit-fill', 'data-printfit-pageno', 'id'].forEach(function (a) { c.removeAttribute(a); });
                ['caption', 'colgroup', 'thead'].forEach(function (s) { all(t, ':scope > ' + s).forEach(function (n) { c.appendChild(n.cloneNode(true)); }); });
                b.className = body.className;
                rows.slice(p[0], p[1]).forEach(function (row) { b.appendChild(row); });       // 入力値を保つため行は複製せず移す
                if (fill) for (k = p[1] - p[0]; k < (i ? per : first); k++) { r = document.createElement('tr'); r.className = 'printfit-blank'; for (x = 0; x < cols; x++) { r.appendChild(document.createElement('td')).textContent = ' '; } b.appendChild(r); }
                c.appendChild(b);
                if (t.tFoot && i === parts.length - 1) c.appendChild(t.tFoot.cloneNode(true));
                sheet.appendChild(c);
                if (no) { x = document.createElement('div'); x.className = 'printfit-pageno'; x.textContent = format(label, new Date(), { page: i + 1, pages: parts.length }); sheet.appendChild(x); }
                box.appendChild(sheet);
            });
            addClass(t, 'printfit-off'); setStyle(t, 'display', 'none');
            undo.push(function () { rows.forEach(function (row) { body.appendChild(row); }); box.remove(); });
        });
    }
    // 1枚（page）または横幅（width）に収まる倍率を探す
    function fit(root, pg) {
        each(root, '[data-printfit-fit]', function (e) {
            if (!visible(e)) return;
            var mode = e.getAttribute('data-printfit-fit') === 'width' ? 'width' : 'page', px = 96 / 25.4, W = pg.innerWidth * px, H = pg.innerHeight * px - 2;
            var lo = Math.min(1, Math.max(0.05, Number(cfg.minScale) || DEFAULTS.minScale)), hi = 1, z, k;
            // 画面用の余白やスクロールバーに左右されないよう、用紙幅の枠で測る
            var hold = document.createElement('div'), mark = document.createComment('printfit');
            hold.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;width:' + W + 'px;height:auto;overflow:visible';
            var sx = window.scrollX, sy = window.scrollY, focus = document.activeElement, before = e.getAttribute('style');
            e.parentNode.insertBefore(mark, e); e.parentNode.insertBefore(hold, e); hold.appendChild(e);
            function ok(s) {
                e.style.setProperty('zoom', String(s), 'important');
                return hold.scrollWidth <= W + 1 && (mode === 'width' || hold.offsetHeight <= H);
            }
            try {
                if (ok(1)) z = 1;
                else { for (k = 0; k < 10; k++) { z = (lo + hi) / 2; if (ok(z)) lo = z; else hi = z; } z = Math.floor(lo * 1000) / 1000; if (!ok(z)) console.warn('PrintFit: 縮小の下限（' + cfg.minScale + '）でも収まりません', e); }
            } finally {
                restoreStyle(e, before);
                mark.parentNode.insertBefore(e, mark); mark.remove(); hold.remove();
                if (focus && focus !== document.activeElement && focus.focus) focus.focus({ preventScroll: true });
                window.scrollTo(sx, sy);
            }
            if (z < 1) setStyle(e, 'zoom', String(z));
            e.setAttribute('data-printfit-scale', String(z));
            undo.push(function () { e.removeAttribute('data-printfit-scale'); });
        });
    }
    // 印刷日時。子要素も含めて、元の中身に戻す
    function stamp(root, now) {
        each(root, '[data-printfit-stamp]', function (e) {
            var f = e.getAttribute('data-printfit-stamp') || '印刷日時: {date} {time}', old = Array.prototype.slice.call(e.childNodes);
            e.textContent = format(f, now);
            undo.push(function () { e.textContent = ''; old.forEach(function (n) { e.appendChild(n); }); });
        });
    }
    // 「PDF に保存」のときの既定のファイル名は document.title になる
    function title(root, now) {
        var h = (root.hasAttribute('data-printfit-title') ? root : null) || root.querySelector('[data-printfit-title]') || document.querySelector('[data-printfit-title]');
        var f = h && h.getAttribute('data-printfit-title');
        if (!f) return;
        var old = document.title;
        document.title = format(f, now, { title: old });
        undo.push(function () { document.title = old; });
    }

    function attr(name, el) {
        var h = el && (el.hasAttribute(name) ? el : el.querySelector('[' + name + ']')) || document.querySelector('[' + name + ']');
        return h ? h.getAttribute(name) : null;
    }
    function pageOf(el) {
        return { size: attr('data-printfit-size', el) || cfg.size + ' ' + cfg.orientation, margin: attr('data-printfit-margin', el) || cfg.margin };
    }
    function prepare() {
        if (active) return;
        active = true; undo = [];
        var root = target || document.body, now = new Date(), s = pageOf(root), pg;
        try {
            try { pg = paper(s.size, s.margin); }
            catch (e) { console.error(e); pg = paper(cfg.size + ' ' + cfg.orientation, cfg.margin); }
            if (cfg.page) {
                pageStyle = styleTag('@page{size:' + pg.css + ';margin:' + pg.margin.map(function (m) { return m + 'mm'; }).join(' ') + '}');
                document.head.appendChild(pageStyle);
            }
            emit('printfit:before', { target: target, paper: pg });
            // 範囲の分離を先に行う。表を分けたときに作る要素が、周りとして隠されないようにする
            if (target) isolate(target);
            title(root, now); openUp(root); textareas(root); stamp(root, now); splitTables(root); fit(root, pg);
            emit('printfit:ready', { target: target, paper: pg });
        } catch (e) { console.error('PrintFit:', e); }
    }
    function cleanup() {
        if (!active) return;
        while (undo.length) { try { undo.pop()(); } catch (e) { console.error('PrintFit:', e); } }
        if (pageStyle) { pageStyle.remove(); pageStyle = null; }
        var t = target;
        active = false; target = null;
        emit('printfit:done', { target: t });
    }
    function print(el) {
        if (active) { window.print(); return; }
        target = find(el);
        prepare(); window.print();              // 終わりは afterprint で受け取る
    }
    window.addEventListener('beforeprint', prepare);
    window.addEventListener('afterprint', cleanup);
    document.addEventListener('click', function (e) {
        var b = e.target && e.target.closest && e.target.closest('[data-printfit-print]');
        if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
        e.preventDefault();
        try { print(b.getAttribute('data-printfit-print') || null); }
        catch (err) { console.error(err); }
    });

    extend(api, {
        config: cfg,
        configure: function (o) { extend(cfg, o || {}); return cfg; },
        print: print,
        prepare: function (el) { if (active) return; target = find(el); prepare(); },
        cleanup: cleanup,
        isActive: function () { return active; }
    });
    return api;
});
