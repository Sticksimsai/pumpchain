# PumpChain

A launchpad on top of Pump. Every coin is paired with $PUMP, and part of every trade goes to holders.

- `public/` is the site. No build step. Render serves it as a static site (`render.yaml`).
- `engine/` is the live side: market data, quotes, trades and launches, built on Pump's SDK. It is bundled into `public/engine.js`:

      cd engine && npm install && npm run build

- `studio/` holds the film sources.

## How it runs

There is no server. The visitor's browser reads a public Solana node, GeckoTerminal and DexScreener, gets swap routes from Jupiter, and stores launch pictures on Arweave. Every transaction is rehearsed against the live chain before the wallet is asked to sign it, and only the visitor's wallet signs.

On your own domain the site is live. Add `?demo` to any address for the sample-coin version.

## Settings (`public/config.js`)

- `rpc`: your own Solana node address, for example from Helius. Anyone can read it, so lock the key to your domain first. It is faster, and turns on wallet-by-wallet holder lists.
- `ending`: the letters every launched coin's address ends in. Keep it to 4, each extra one takes 58 times longer to find. Addresses never use 0, O, I or l.
- `bank`: how many ready addresses each visitor's browser keeps, 20 by default.
- `hide`: coin addresses to keep off the board.

## Backend (`api/`)
A small Node service that holds the keys a public page can't. `SOLANATRACKER_API_KEY` is read from the Trenched service on Render. Set `PUMP_API_KEY` (from developers.pump.fun) on its Environment page to switch on Pump profile pictures and callouts. `DAILY_CALLS` caps Solana Tracker use, 5,000 a day by default, since the key is shared. If the service is asleep or down the site still works, with fewer trades and no names.
