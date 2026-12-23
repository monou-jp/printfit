const test = require('node:test'), assert = require('node:assert/strict');
const { paper, chunks } = require('../printfit.js');
test('用紙と余白', () => {
  assert.equal(paper('A4').css, '210mm 297mm'); const p = paper('a4 landscape', '10 15'); assert.deepEqual([p.innerWidth, p.innerHeight], [267, 190]); assert.equal(paper('B5 横').width, 257); assert.throws(() => paper('A9')); assert.throws(() => paper('A4', 'x'));
});
test('表の分割', () => { assert.deepEqual(chunks(45, 20), [[0, 20], [20, 40], [40, 45]]); assert.deepEqual(chunks(40, 20, 15), [[0, 15], [15, 35], [35, 40]]); assert.deepEqual(chunks(0, 20), [[0, 0]]); });
