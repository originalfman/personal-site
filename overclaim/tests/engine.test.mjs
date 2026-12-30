import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, encodeState, decodeState, EXAMPLE } from '../assets/engine.js';

const near = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) < tol, `${a} is not close to ${b}`);

test('example reconciles to hand-worked figures', () => {
  const r = analyse(EXAMPLE);
  assert.equal(r.claimed, 498000);
  assert.equal(r.spend, 117000);
  assert.equal(r.impossible, 98000);
  assert.equal(r.ceiling, 300000);
  near(r.possibleShare, 0.6024);
  near(r.breakEvenRoas, 2.2222);
  assert.equal(r.keptAfterAds, 63000);
  near(r.costPerNew, 30.685, 0.01);
  near(r.firstOrderMargin, 29.268, 0.01);
  near(r.channels[0].needed, 0.5848);
  assert.deepEqual(r.channels.map((c) => c.verdict), ['close', 'close', 'headroom', 'loses']);
});

test('claims below the ceiling are not marked down', () => {
  const r = analyse({ ...EXAMPLE, channels: [{ name: 'Meta', spend: 20000, claimed: 100000 }] });
  assert.equal(r.possibleShare, 1);
  assert.equal(r.impossible, 0);
  assert.equal(r.channels[0].verdict, 'headroom');
});

test('VAT is removed from claims and nothing else', () => {
  const r = analyse({ ...EXAMPLE, claimsIncludeVat: true });
  near(r.claimed, 415000);
  assert.equal(r.revenue, 400000);
  assert.equal(r.spend, 117000);
});

test('a channel can need more proof than sales allow', () => {
  const r = analyse({ ...EXAMPLE, baselinePct: 40 });
  assert.equal(r.channels[0].verdict, 'unproven');
});

test('empty, zero and nonsense inputs never produce NaN', () => {
  for (const input of [
    {}, { channels: [] },
    { revenue: -5, orders: NaN, marginPct: 0, channels: [{ spend: 10, claimed: 0 }] },
    { revenue: 100, marginPct: 400, baselinePct: 100, channels: [{ spend: 0, claimed: 10 }] },
  ]) {
    const walk = (v) => {
      if (typeof v === 'number') assert.ok(!Number.isNaN(v));
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(analyse(input));
  }
});

test('spend with no claimed sales loses money', () => {
  const r = analyse({ ...EXAMPLE, channels: [{ name: 'X', spend: 500, claimed: 0 }, { name: 'Y', spend: 1, claimed: 100 }] });
  assert.equal(r.channels[0].verdict, 'loses');
});

test('share links round trip and reject bad ones', () => {
  assert.deepEqual(decodeState('#' + encodeState(EXAMPLE)), EXAMPLE);
  assert.equal(decodeState('#audit'), null);
  assert.equal(decodeState('#revenue=1&ch=notjson'), null);
  const odd = { ...EXAMPLE, channels: [{ name: '<b>&=#é', spend: 1, claimed: 2 }] };
  assert.deepEqual(decodeState('#' + encodeState(odd)), odd);
});
