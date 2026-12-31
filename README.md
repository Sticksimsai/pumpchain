# PumpChain

A launchpad on top of Pump where every coin is paired with $PUMP and a cut of each trade goes to holders.

**Status: preview.** Coins, prices, trades and balances are generated in the browser. Nothing is sent to Solana yet.

## Run it

It's a static site with no build step. Serve `public/` and send unknown paths to `index.html`.

    npx serve -s public

## Layout

- `public/index.html`: markup and styles
- `public/app.js`: market model, board, coin pages, trading, launch, wallet popup, routing
- `public/docs.js`: docs content
- `public/media`: characters, films and clips
- `studio`: source for the characters, films and soundtracks
- `render.yaml`: static site setup for Render

## Going live

Replace the market model at the top of `app.js` with reads and transactions from `@pump-fun/pump-sdk`. The docs page "For developers" has the create call.
