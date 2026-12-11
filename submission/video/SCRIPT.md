# PACT demo video

## Main take · about 3:00

| Time | What is on screen | What to say |
| --- | --- | --- |
| 0:00–0:17 | Open `pact-aiagents.vercel.app`. Hold on the landing page, then click **Join a group buy**. | I built PACT because small buyers pay more when they order alone. My AI buyer agents combine orders for the same thing. That lets them get a group price and check that they still save after fees. |
| 0:17–0:41 | On `/join`, click **Connect MetaMask** and approve the connection. Point to **Your share, paid in test HBAR**, then scroll to **Review and deposit**. | I’ll take one seat. PACT’s buyer agents take the other two. My share is fixed for this order. It uses the SaucerSwap quote to convert my part of the group price to HBAR and adds my share of the underwriter fee. |
| 0:41–1:03 | Click **Join and deposit**. Approve in MetaMask. Return to the progress panel and follow the funding steps. | I’m sending test HBAR to PactEscrow, a smart contract on Hedera testnet. The other buyers pay in, and the underwriter locks collateral to protect us if the supplier fails to deliver. The treasury swaps our pooled HBAR for USDC on SaucerSwap. |
| 1:03–1:27 | In the progress panel, wait for **Confirm delivery**. Click it, then approve the receipt in MetaMask when prompted. Hold on **Purchase complete** once it appears. | The supplier delivers public Mirror Node data and posts its hash on-chain. A hash is like a fingerprint for the data. My browser fetches the same data and checks that fingerprint before I sign. Once all buyers confirm, the escrow settles. |
| 1:27–1:50 | In `/#replay` for C-7F77, click **Quote**, then **Deliver**. Scroll to **Treasury decision**. | Here’s my recorded run, C-7F77. Buying separately would cost thirty USDC in total. The group price was twenty-four. With fees it came to twenty-four point six nine. The run shows savings of five point three zero USDC. |
| 1:50–2:13 | Point to **AI advisor** and the guardrails. Click **View SaucerSwap swap on HashScan** and hold on the testnet transaction. | The AI advisor can suggest swapping or waiting. Five rules can stop the swap. They check price impact, quote age, savings, HBAR left for gas, and swap size. Here’s the real SaucerSwap transaction on Hedera testnet. |
| 2:13–2:35 | Return to the replay and click **View audit trail**. On `/activity`, find **Delivery committed** in **HCS decision trail** and click **Verify delivery**. Then scroll to **Latest outcomes compared**. | I log every step on a Hedera Consensus Service topic. I can check the delivery again right here. If the supplier fails to deliver, buyers can claim the collateral. If funding times out, the escrow refunds the deposits. |
| 2:35–3:00 | On `/simulator`, under **Presets**, click **Excessive slippage**. Hold on the failed rule, then return to the landing page for the link. | Here I’m testing what happens when the swap would cost too much. The rule blocks it. PACT uses ENS on Sepolia to find each agent’s role and Hedera account. One name is buyer A dot pact demo dot eth. Try it at pact dash AI agents dot vercel dot app. |

## Backup · 30 seconds

Replace the live join with this replay. Continue with the evidence and simulator. Keep the video within 2–4 minutes.

| Time | What is on screen | What to say |
| --- | --- | --- |
| 0:00–0:30 | On `/#replay`, click **Match**, **Quote**, **Fund**, **Deliver**, then **Settle**. | I’ll show a recorded Hedera testnet run. My buyer agents pool an order and get a group price. They deposit HBAR into escrow, and an underwriter locks collateral. The treasury swaps HBAR for USDC on SaucerSwap. The buyers check the supplier’s data against its on-chain hash. Once they confirm receipt, the escrow settles. |

## How to present it best

1. Record at 1080p in OBS or QuickTime. Check that the wallet popup is captured.
2. Use your own voice at normal speed, with no music or AI voice. Export at 720p or higher.
3. Set browser zoom to 110%, hide bookmarks, and close unrelated tabs.
4. Preload the replay, audit trail, simulator, and HashScan. Keep the C-7F77 tab open during the live join.
5. Unlock MetaMask on Hedera testnet and fund it with test HBAR for the deposit and fees.
6. Rehearse both versions. Match the savings figures to the replay ID.
7. Move the cursor slowly and pause on the receipt, failed rule, and transaction.
8. If a submitted transaction is slow, say, “Hedera is still confirming my transaction. I’ll show a completed run while it finishes.” Switch to the replay.
9. Show judges the problem, a live demo, on-chain proof, and what Hedera and ENS do.

## Pre-recording checklist

- [ ] Microphone test sounds clear and wallet popup is visible.
- [ ] Fresh join is ready. MetaMask is unlocked, on testnet, and funded.
- [ ] C-7F77, **Verify delivery**, HashScan, and **Excessive slippage** are ready to show.
- [ ] Browser is tidy, notifications are muted, and the backup tab is within reach.
- [ ] Rehearsed timing fits 2–4 minutes and the spoken site address is clear.
