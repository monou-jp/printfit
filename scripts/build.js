// printfit.js から printfit.min.js を作り、GitHub Pages 用に docs/ へ写す。
// README.md・docs/index.html にある CDN の版と SRI（integrity）も書き換える。
//   npm run build   … 作成して書き出す
//   npm run check   … 書き出さずに、手元のファイルが最新か確かめる（CI 用）
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { minify } = require('terser');

const root = path.join(__dirname, '..');
const check = process.argv.includes('--check');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// <script src=".../printfit@1.2.3/printfit.min.js" integrity="sha384-…"（HTML では &quot; のこともある）
const CDN = /(printfit@)[0-9][0-9A-Za-z.-]*(\/printfit\.min\.js(?:"|&quot;)\s+integrity=(?:"|&quot;))sha384-[A-Za-z0-9+/=]+/g;

(async () => {
    const src = read('printfit.js');
    const version = /var VERSION = '([^']+)'/.exec(src)[1];
    const pkg = JSON.parse(read('package.json'));
    if (pkg.version !== version) throw new Error(`package.json (${pkg.version}) と printfit.js (${version}) の版が違います`);
    if (!src.includes(' * PrintFit v' + version + ' ')) throw new Error('printfit.js 冒頭のコメントの版が ' + version + ' ではありません');

    const out = await minify(src, {
        compress: { passes: 2 },
        mangle: true,
        format: { comments: /^!/ },
    });
    const min = out.code + '\n';
    const sri = 'sha384-' + crypto.createHash('sha384').update(min, 'utf8').digest('base64');
    const files = {
        'printfit.min.js': min,
        'docs/printfit.js': src,
        'docs/printfit.min.js': min,
    };
    for (const f of ['README.md', 'docs/index.html']) {
        files[f] = read(f).replace(CDN, (all, a, b) => a + version + b + sri);
    }
    const stale = [];
    for (const [f, body] of Object.entries(files)) {
        const p = path.join(root, f);
        const now = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
        if (now === body) continue;
        if (check) stale.push(f);
        else { fs.writeFileSync(p, body); console.log('wrote', f, `(${Buffer.byteLength(body)} bytes)`); }
    }
    if (stale.length) {
        console.error('最新ではありません。npm run build を実行してください:', stale.join(', '));
        process.exit(1);
    }
    console.log(`v${version}  printfit.min.js ${Buffer.byteLength(min)} bytes  ${sri}`);
})().catch((e) => { console.error(e); process.exit(1); });
