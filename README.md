# ledger-explorer

A block explorer for a small generated blockchain. Search by block height, block hash, transaction hash or address, and click through from any block to its transactions and from any transaction to the accounts involved.

The demo chain is produced by a seeded generator, so it looks the same on every run. The explorer checks the chain when the page loads and shows the result at the top.

## What the validator checks

- each block's height matches its position
- each block points at the hash of its parent
- block and transaction hashes match their contents
- every account's nonces count up from zero without gaps

Changing any amount or link in the chain makes one of these checks fail, and the tests cover that.

## Run it

```
npm test
python3 -m http.server 8000
```

Open `http://localhost:8000`. The page loads ES modules, so it needs a server rather than a `file://` URL. The same `src/ledger.js` runs in Node and the browser.

To point the explorer at real chain data, replace the call to `generate` in `index.html` with a fetch from a node's API that returns the same block shape.

## License

MIT
