// Deterministic mock ledger plus the validation and search logic an explorer needs.
import { createHash } from 'node:crypto';

const sha = (s) => createHash('sha256').update(s).digest('hex');

export function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const txHash = (tx) => sha(`${tx.from}|${tx.to}|${tx.amount}|${tx.nonce}`);

export function blockHash(b) {
  return sha(`${b.height}|${b.prevHash}|${b.time}|${b.txs.map((t) => t.hash).join(',')}`);
}

export function generate({ blocks = 50, seed = 1, accounts = 12 } = {}) {
  const rnd = mulberry32(seed);
  const addrs = Array.from({ length: accounts }, (_, i) => 'addr' + sha(`acct${seed}-${i}`).slice(0, 12));
  const nonces = new Map();
  const chain = [];
  let prevHash = '0'.repeat(64);
  for (let h = 0; h < blocks; h++) {
    const txs = [];
    const n = Math.floor(rnd() * 6);
    for (let i = 0; i < n; i++) {
      const from = addrs[Math.floor(rnd() * accounts)];
      let to = addrs[Math.floor(rnd() * accounts)];
      if (to === from) to = addrs[(addrs.indexOf(from) + 1) % accounts];
      const nonce = nonces.get(from) ?? 0;
      nonces.set(from, nonce + 1);
      const tx = { from, to, amount: Math.floor(rnd() * 1000) + 1, nonce };
      tx.hash = txHash(tx);
      txs.push(tx);
    }
    const b = { height: h, prevHash, time: 1_700_000_000 + h * 12, txs };
    b.hash = blockHash(b);
    chain.push(b);
    prevHash = b.hash;
  }
  return chain;
}

// Returns a list of problems; an empty list means the chain is internally consistent.
export function validate(chain) {
  const problems = [];
  chain.forEach((b, i) => {
    if (b.height !== i) problems.push(`block ${i}: wrong height ${b.height}`);
    if (i > 0 && b.prevHash !== chain[i - 1].hash) problems.push(`block ${i}: prevHash does not match parent`);
    if (b.hash !== blockHash(b)) problems.push(`block ${i}: hash mismatch`);
    b.txs.forEach((t, j) => {
      if (t.hash !== txHash(t)) problems.push(`block ${i} tx ${j}: hash mismatch`);
    });
  });
  const seen = new Map();
  for (const b of chain) for (const t of b.txs) {
    const expected = seen.get(t.from) ?? 0;
    if (t.nonce !== expected) problems.push(`tx ${t.hash.slice(0, 8)}: nonce ${t.nonce}, expected ${expected}`);
    seen.set(t.from, expected + 1);
  }
  return problems;
}

export function balances(chain, initial = 10_000) {
  const bal = new Map();
  const get = (a) => bal.get(a) ?? initial;
  for (const b of chain) for (const t of b.txs) {
    bal.set(t.from, get(t.from) - t.amount);
    bal.set(t.to, get(t.to) + t.amount);
  }
  return bal;
}

// Search by block height, block hash, tx hash or address (prefix match for hashes).
export function search(chain, query) {
  const q = String(query).trim().toLowerCase();
  if (!q) return { type: 'none' };
  if (/^\d+$/.test(q) && chain[Number(q)]) return { type: 'block', block: chain[Number(q)] };
  for (const b of chain) {
    if (b.hash.startsWith(q) && q.length >= 6) return { type: 'block', block: b };
    for (const t of b.txs) {
      if (t.hash.startsWith(q) && q.length >= 6) return { type: 'tx', tx: t, block: b.height };
    }
  }
  if (q.startsWith('addr')) {
    const txs = [];
    for (const b of chain) for (const t of b.txs) {
      if (t.from === q || t.to === q) txs.push({ ...t, block: b.height });
    }
    if (txs.length) return { type: 'address', address: q, txs, balance: balances(chain).get(q) ?? 10_000 };
  }
  return { type: 'none' };
}
