import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, validate, search, balances } from '../src/ledger.js';

test('generation is deterministic for a given seed', () => {
  assert.deepEqual(generate({ seed: 5 }), generate({ seed: 5 }));
  assert.notDeepEqual(generate({ seed: 5 }), generate({ seed: 6 }));
});

test('a generated chain validates cleanly', () => {
  assert.deepEqual(validate(generate({ blocks: 80 })), []);
});

test('tampering with a transaction is detected', () => {
  const chain = generate({ blocks: 30, seed: 2 });
  const b = chain.find((x) => x.txs.length);
  b.txs[0].amount += 1;
  assert.ok(validate(chain).some((p) => /hash mismatch/.test(p)));
});

test('breaking the parent link is detected', () => {
  const chain = generate({ blocks: 10 });
  chain[5].prevHash = 'f'.repeat(64);
  assert.ok(validate(chain).some((p) => /prevHash/.test(p)));
});

test('balances conserve total supply', () => {
  const chain = generate({ blocks: 60 });
  const bal = balances(chain);
  const total = [...bal.values()].reduce((a, b) => a + b, 0);
  const touched = bal.size;
  assert.equal(total, touched * 10_000);
});

test('search finds blocks by height and hash prefix, and txs by hash', () => {
  const chain = generate({ blocks: 40 });
  assert.equal(search(chain, '7').block.height, 7);
  assert.equal(search(chain, chain[9].hash.slice(0, 10)).block.height, 9);
  const b = chain.find((x) => x.txs.length);
  const r = search(chain, b.txs[0].hash.slice(0, 12));
  assert.equal(r.type, 'tx');
  assert.equal(r.block, b.height);
});

test('search by address lists its transactions and balance', () => {
  const chain = generate({ blocks: 40 });
  const addr = chain.find((x) => x.txs.length).txs[0].from;
  const r = search(chain, addr);
  assert.equal(r.type, 'address');
  assert.ok(r.txs.length >= 1);
  assert.equal(typeof r.balance, 'number');
});

test('unknown queries return none', () => {
  const chain = generate({ blocks: 5 });
  assert.equal(search(chain, 'zzzzzz').type, 'none');
  assert.equal(search(chain, '').type, 'none');
  assert.equal(search(chain, '9999').type, 'none');
});
