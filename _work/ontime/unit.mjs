// 시각 계산만 따로: node unit.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
new Function(readFileSync(new URL('../../엔트리 정각 글쓰기/timing.js', import.meta.url), 'utf8'))();
const { estimate, nextProbe, lagOf, sendAt } = globalThis.OnTimeTiming;
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const errors = [];
for (let k = 0; k < 2000; k++) {
  const real = (rnd() - 0.5) * 6000;
  let now = 1.8e12 + rnd() * 1e5;
  const samples = [];
  let est = null;
  for (let i = 0; i < 12; i++) {
    const sent = est ? nextProbe(est, now) : now;
    assert.ok(sent >= now && sent < now + 1400);
    const up = 13 + rnd() * 4 + (rnd() < 0.1 ? 80 : 0);
    const down = 13 + rnd() * 4 + (rnd() < 0.1 ? 80 : 0);
    now = sent + up + down;
    samples.push({ sent, got: now, date: Math.floor((sent + up + real) / 1000) * 1000 });
    est = estimate(samples);
  }
  errors.push(Math.abs(est.offset - real));
}
errors.sort((a, b) => a - b);
const at = (q) => errors[Math.ceil(q * errors.length) - 1];
console.log('서버 시계 오차 (열에 두 번꼴로 80 ms씩 튀는 통신):', ['중간 ' + at(0.5).toFixed(1), '99% ' + at(0.99).toFixed(1), '최대 ' + at(1).toFixed(1)].join(', '), 'ms');
assert.ok(at(0.99) < 10 && at(1) < 30); // 30 = 기본 여유
assert.equal(lagOf([], 30), 15);
assert.equal(lagOf([200], 30), 15); // 하나뿐이면 튀는 값을 믿지 않는다
assert.equal(lagOf([60, 45, 300], 30), 45);
assert.equal(lagOf([8732, 9000], 30), 15); // 붙잡혔던 값은 배우지 않는다
assert.equal(sendAt(1000, 30, { offset: 100 }, 40), 890);
assert.equal(estimate([]), null);
console.log('ok');
