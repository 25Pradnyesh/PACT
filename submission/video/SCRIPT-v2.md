# PACT demo video

**Target runtime: 3:00.** Slide numbers refer to [the v2 deck](../slides-v2/deck.html). Times are cut points in the edit.

| Time | On screen | What to say |
| --- | --- | --- |
| 0:00–0:20 | **Slide 3/7.** Open on the architecture diagram. Trace the buyers and underwriter into PactEscrow, then follow the treasury through SaucerSwap to the supplier and the green HCS receipt. | I built PACT so AI agents can pool orders. The buyers put HBAR into PactEscrow. An underwriter locks a bond. The treasury swaps the pooled HBAR for USDC on SaucerSwap and pays the supplier. Hedera keeps a public record of the whole run. |
| 0:20–0:24 | **Slide 1/7.** Quick title card. | This is PACT. AI agents buy better together. |
| 0:24–0:34 | Landing page `/`. Show the hero, then move to `/#replay`. Hold on the run ID. | On the landing page, I can replay a completed purchase. Here, three buyers each want a thousand market data API credits from PACT Data. |
| 0:34–0:44 | **Slide 2/7.** Point to the before and after cards. | Alone, each buyer gets a quote for ten USDC. I pool the three orders and get a quote for eight each, before fees. |
| 0:44–1:08 | Terminal. Run `pnpm scenario success` on Hedera testnet. Show the ENS lookup, then hold on the actual treasury decision and swap result. Overlay **Live terminal run** and keep its coalition ID visible. | I’ll start a fresh run in the terminal. I use ENS on Sepolia to look up each agent’s role and Hedera account. Here’s buyer-a.pactdemo.eth. Watch the treasury. The advisor proposes a swap. The rules pass, and the agent makes the swap on Hedera testnet. |
| 1:08–1:13 | **Slide 4/7.** Wallet title card. | Now I’ll take a buyer seat myself. |
| 1:13–1:36 | `/join`. Click **Connect MetaMask**, then **Join and deposit**. Capture the approval and the funding progress. Overlay **Live wallet run**. | My MetaMask wallet is Buyer A. PACT’s agents take seats B and C. I approve my share in test HBAR. The other buyers fund their shares, and the underwriter locks its bond. If funding expires, I get my deposit back. If the supplier fails to deliver, the collateral goes to the buyers. |
| 1:36–1:50 | On `/join`, click **Confirm delivery**, capture the MetaMask approval, then hold on **Purchase complete** when it appears. | The supplier delivers public Mirror Node data and commits its hash on-chain. My browser checks the same data against that hash. I sign my receipt, escrow settles, and the bond goes back to the underwriter. |
| 1:50–2:11 | Open the pinned C-7F77 `/activity` page. Scroll through the HCS decision trail and the payment amounts. Click **Verify delivery** on the delivery entry. Cut to the preloaded HashScan tabs for the topic and the swap from the replay’s **Deliver** step. | I’ll switch to the recorded run, C-7F77. This log comes from Hedera Consensus Service through the Mirror Node. I can see who acted, what moved, and when. I’ll verify the delivery again here. On HashScan, I can open the public topic and the actual swap transaction. |
| 2:11–2:25 | **Slide 6/7.** Hold on the C-7F77 figures, public HCS topic and escrow address. | Buying alone came to thirty USDC. The group quote was twenty-four. The app shows twenty-four sixty-nine after fees, swap costs, and gas. The buyers saved five point three zero USDC, or seventeen point six percent. |
| 2:25–2:38 | **Slide 5/7.** Point across the five guardrails. | I let the advisor suggest swapping or waiting. Five rules have the final say. They check price impact, quote age, savings after fees, HBAR left for gas, and swap size. |
| 2:38–2:52 | `/simulator`. Select **Excessive slippage**. Hold on the failed rule, the blocked result and the simulation label. | I’ll try a worse quote in the simulator. The price impact is too high, so the rule blocks the swap. This one is simulated. The app labels which events are real and which are simulated. |
| 2:52–3:00 | **Slide 7/7.** Hold the URL through the last frame. | Try it at pact dash AI agents dot vercel dot app. It’s all on testnet, with free test tokens. |

## How to record

1. Capture at 1920×1080. Give the terminal and evidence rows enough zoom to read. Make sure the capture includes the MetaMask popup. Keep keys and environment files off screen.
2. Before starting either fresh run, pin C-7F77 from the landing replay using **View audit trail**. Preload its HashScan topic and swap links, the simulator, and the seven deck slides.
3. Record the terminal and wallet runs separately. Confirm the terminal advisor is enabled and check that its recorded proposal and swap match the narration. Unlock MetaMask on Hedera testnet and fund it with test HBAR for the deposit and gas.
4. Cut confirmation waits in the edit and hold on the real results. If the wallet run stalls, say “Hedera is still confirming my transaction. I’ll show a completed run,” then cut to the pinned C-7F77 evidence. Record narration to the cut points above.
