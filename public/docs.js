/* Docs pages: [slug, group, title, html] */
window.DOCS=[
['introduction','Start','Introduction',`<p>PumpChain is a launchpad on top of Pump. Every coin launched here is paired with $PUMP, and part of every trade goes to the people holding the coin.</p>
<video muted loop playsinline preload="none" data-v="pair" aria-label="A coin and a $PUMP coin pairing up"></video>
<h2>What makes it different</h2><ul><li>Coins trade against $PUMP, not SOL.</li><li>Every coin is a Pump Holder Rewards coin, so holders get the creator's share of the fee.</li><li>Rewards are paid in $PUMP. There's nothing to claim.</li></ul>
<h2>What PumpChain runs, and what Pump runs</h2><p>Curves, trading, graduation and reward payouts all run on Pump's own Solana programs. PumpChain is the site on top: the board, coin pages, launch form and rewards view.</p>
<p class="note">Prices, trades and balances come straight from Solana. Trades and launches here use real money, and nothing moves until you approve it in your wallet.</p>`],
['quick-start','Start','Quick start',`<ol><li><b>Connect.</b> Press Connect and pick a wallet. Phantom, Solflare, Backpack and other Solana wallets work.</li><li><b>Pick a coin.</b> Open one from the board. The chart, trades, holders and token info are on one page.</li><li><b>Buy.</b> Choose $PUMP, SOL or USDC, enter an amount, check the price impact and press Buy.</li><li><b>Hold.</b> Keep about $20 or more of the coin to be counted in payouts.</li><li><b>Check Rewards.</b> See what each coin has paid you.</li></ol><p><a class="btn pri" href="#home">Open the board</a></p>`],
['launch','Guides','Launch a coin',`<p>You need a name, a ticker and a picture. The rest is optional.</p>
<table><thead><tr><th>Field</th><th>Rules</th></tr></thead><tbody><tr><td>Name</td><td>Up to 32 characters</td></tr><tr><td>Ticker</td><td>1 to 10 letters or numbers</td></tr><tr><td>Picture</td><td>PNG, JPG, GIF or WebP, up to 15 MB. It is cropped square and shrunk to under 100 KB. Small GIFs keep moving</td></tr><tr><td>Holder cut</td><td>0.01% to 1%, the most Pump allows right now</td></tr><tr><td>First buy</td><td>Optional, in $PUMP</td></tr></tbody></table>
<h2>Wallets on the chart</h2><p>Each bubble on a coin's chart is a wallet that traded it. Buys sit under the candle with a green ring, sells sit above it with a red one, and bigger trades get bigger bubbles. Tap one to see what it paid and how the coin has moved since. Names come from public trader lists. A known name on a coin is not a reason to buy it.</p><h2>The PUMP address</h2><p>Every coin launched on PumpChain gets an address ending in <code>PUMP</code>, in capitals. Coins made on Pump itself usually end in lowercase <code>pump</code>. Your browser keeps up to 20 ready addresses on your device and tops them up in the background once you connect a wallet or head to the launch page. The keys never leave your browser. The ending shows where a coin was most likely launched. It isn't a safety check, since anyone with enough computing time could make an address with the same ending.</p><h2>Choosing the holder cut</h2><p>The cut comes out of every buy and sell. A higher cut pays holders more per trade but makes trading cost more, which can put traders off. It can't be edited after launch. Only a community takeover handled by Pump can change it.</p>
<h2>What it costs</h2><p>Pump doesn't charge to create a coin. You pay the Solana network fee and a small SOL deposit for the coin's accounts. Buys and sells in the block the coin is created in can carry an extra Pump fee, currently 1%.</p><p><a class="btn pri" href="#launch">Launch a coin</a></p>`],
['trading','Guides','Trading',`<p>Each coin starts on a bonding curve. Buying moves the price up the curve and selling moves it back down.</p>
<video muted loop playsinline preload="none" data-v="trade" aria-label="A coin hopping up a rising chart"></video>
<h2>Paying with SOL or USDC</h2><p>Coins are priced in $PUMP. If you pay with SOL or USDC, the trade swaps to $PUMP first, then into the coin. Sells pay out in $PUMP, SOL or USDC, your choice.</p>
<h2>Price impact and slippage</h2><p><b>Price impact</b> is how far your own trade moves the price. Small coins move a lot. <b>Max slippage</b> is the worst price you'll accept if others trade before you. If the price moves past it, the trade fails and you keep your funds, minus the network fee.</p>`],
['rewards','Guides','Holder rewards',`<video muted loop playsinline preload="none" data-v="pay" aria-label="$PUMP coins landing on three holders"></video>
<p>The holder cut from each trade goes into the coin's vault. Pump then pays the vault out to eligible wallets, split by how much each one holds.</p>
<h2>Who gets paid</h2><p>Wallets holding about $20 or more of the coin. The bonding curve and pool don't count as holders. Pump sets the minimum and can change it.</p>
<h2>When</h2><p>From time to time. There's no fixed schedule. A vault needs enough in it to cover the cost of sending plus a minimum of about $20. Coins with too many holders for Pump's current limit may be skipped.</p>
<h2>Sending costs</h2><p>The cost of each payout comes out of the vault first, up to $0.20 per eligible wallet on coins paired with a token like $PUMP. What's left goes to holders.</p>
<p class="note">Rewards aren't guaranteed. No volume means nothing to share, and very small vaults may never pay out.</p>`],
['bumps','Guides','Bumps and the board',`<p>The board brings back the original Pump behaviour. When someone trades a coin, it shakes, flashes yellow and jumps to the first spot.</p>
<h2>Sorting</h2><table><thead><tr><th>Tab</th><th>Order</th></tr></thead><tbody><tr><td>Bumped</td><td>Latest trade first</td></tr><tr><td>Trending</td><td>Most recent volume</td></tr><tr><td>New</td><td>Latest launch first</td></tr><tr><td>Almost graduated</td><td>Closest to selling out the curve</td></tr><tr><td>Graduated</td><td>Trading on PumpSwap, biggest first</td></tr><tr><td>Top paying</td><td>Most $PUMP sent to holders in 24h</td></tr></tbody></table>
<h2>Too much movement?</h2><p>Use the Animations switch at the top of the page. The board also holds still while your pointer is over it, so a coin can't jump as you click.</p>
<h2>King of the hill</h2><p>The biggest coin still on its curve holds the crown until another passes it or it graduates.</p>`],
['fees','Reference','Fees',`<video muted loop playsinline preload="none" data-v="cut" aria-label="A slice coming out of a $PUMP coin"></video>
<p>Pump sets its own part. The creator sets the holder cut at launch. PumpChain takes no fee of its own.</p>
<table><thead><tr><th>Part</th><th>On the curve</th><th>On PumpSwap</th></tr></thead><tbody><tr><td>Holders</td><td>0.01% to 1%, the most Pump allows right now</td><td>Same rate</td></tr><tr><td>Pump</td><td>0.95%</td><td>0.05%</td></tr><tr><td>Liquidity pool</td><td>None</td><td>0.20%</td></tr></tbody></table>
<h2>Example</h2><p>A coin with a 1% holder cut costs 1.95% per trade on the curve and 1.25% after it graduates. On a $100 buy on the curve, $1 goes to holders and $0.95 to Pump.</p><p>These are Pump's published rates for coins on a custom pair and can change. <a href="https://pump.fun/docs/fees">Check Pump's fee page</a></p>`],
['graduation','Reference','Graduation',`<p>A coin graduates when its curve sells out. Trading then moves to a PumpSwap pool and carries on there.</p><ul><li>1,000,000,000 coins are created. 793,100,000 of them are sold on the curve.</li><li>The holder cut stays the same after graduating.</li><li>Pump's own fee drops, and a pool fee starts.</li></ul><p>The bar on each coin shows how much of the curve has sold.</p>`],
['wallets','Reference','Wallets',`<p>Press Connect to see your options. Installed wallets show as ready. On a phone, pick your wallet to open PumpChain inside its app.</p><ul><li>Phantom</li><li>Solflare</li><li>Backpack</li><li>Any wallet that supports the Solana Wallet Standard</li></ul><h2>Staying safe</h2><p>PumpChain never asks for your seed phrase or private key. Connecting only shares your public address. Read every transaction in your wallet before you approve it.</p>`],
['developers','Reference','For developers',`<p>The live data and transactions are built in your browser from Pump's SDK, a public Solana node, GeckoTerminal, DexScreener and Jupiter. There's no PumpChain server in the middle. Pictures and coin details are stored on Arweave.</p><p>PumpChain coins are ordinary Pump coins with two choices fixed: the quote is $PUMP, and Holder Rewards is on. Anything that supports Pump custom pairs can trade them.</p>
<h2>Create a coin</h2><pre><code>import { OnlinePumpSdk, PUMP_SDK } from "@pump-fun/pump-sdk";

const PUMP = new PublicKey(
  "pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn");

const sdk = new OnlinePumpSdk(connection);
const quote = await sdk.resolveQuoteMint(PUMP);

const ixs = await PUMP_SDK.createV2AndBuyV2Instructions({
  global: await sdk.fetchGlobal(),
  mint, name, symbol, uri, creator, user,
  quoteMint: quote.mint,
  quoteTokenProgram: quote.quoteTokenProgram,
  quoteAmount,   // first buy, in $PUMP base units
  amount,        // coins out, from the SDK quote
  creatorFeeBps: new BN(100), // 1% holder cut
  holderReward: true,         // permanent
  mayhemMode: false,
});</code></pre>
<p>Set a compute budget of about 500,000 units for create and first buy together. Always take the token program from <code>resolveQuoteMint</code>, since the default only suits SOL and USDC.</p>
<h2>Read a coin</h2><p><code>BondingCurve.isHolderReward</code> says whether fees go to holders. <code>creatorFeeBps</code> is the holder cut. Trade events carry <code>holderRewards</code> for each trade.</p>
<h2>Source</h2><p><a href="https://github.com/pump-fun/pump-public-docs">Pump public docs</a></p>`],
['addresses','Reference','Addresses',`<table><thead><tr><th>What</th><th>Address</th></tr></thead><tbody><tr><td>$PUMP token</td><td><code>pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn</code></td></tr></tbody></table><p>PumpChain has no token of its own listed here. Every coin page has a button that copies its address. Check it against the one you meant to buy, since anyone can reuse a name or picture.</p>`],
['risks','Reference','Risks',`<ul><li><b>Most memecoins lose value fast.</b> Many go to zero. Only use money you can afford to lose.</li><li><b>Two prices move at once.</b> Coins here are priced in $PUMP, so a coin's dollar value falls if $PUMP falls.</li><li><b>Big holders can sell.</b> Check the Holders tab before you buy.</li><li><b>Rewards can stop.</b> They depend on trading volume.</li><li><b>Pump can change things.</b> Fees, minimums and payouts are run by Pump, not PumpChain.</li></ul><p>PumpChain is independent and isn't run or endorsed by Pump. Nothing here is financial advice.</p>`]];
