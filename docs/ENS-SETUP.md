# ENS setup (Sepolia), task B4

The agents look each other up by ENS. Until these records exist, every run falls back to `.env` and the UI shows "From local config". The ENS prize needs them to really resolve.

## 1. What you need

- A browser wallet (MetaMask or Rabby) switched to **Sepolia**.
- Some Sepolia ETH for gas (any Sepolia faucet).
- Testnet USDC on Sepolia: ENSv2 charges `.eth` registrations in testnet stablecoins.

## 2. Register the parent

On https://app.ens.domains (wallet on Sepolia), register `pactdemo.eth`.
If it is taken, pick another name and change **both** `ENS_PARENT_NAME` and `NEXT_PUBLIC_ENS_PARENT_NAME` in `.env`.

## 3. Create 6 subnames with these text records

Open the parent → **Subnames** → **Create subname**. For each row, add the text records exactly as written (lower case, no spaces). `pact.role` and `pact.hedera` are custom keys: use "Add record" → custom.

| Subname | `pact.role` | `pact.hedera` | `description` |
|---|---|---|---|
| `buyer-a` | `buyer` | `0.0.11737962` | Buyer agent A. Joins a coalition only if it beats buying alone. |
| `buyer-b` | `buyer` | `0.0.11737963` | Buyer agent B. Joins a coalition only if it beats buying alone. |
| `buyer-c` | `buyer` | `0.0.11737964` | Buyer agent C. Joins a coalition only if it beats buying alone. |
| `supplier` | `supplier` | `0.0.11737965` | Simulated compute-credit supplier. Quotes solo and group prices. |
| `underwriter` | `underwriter` | `0.0.11737966` | Posts collateral that guarantees delivery, for a fee. |
| `treasury` | `treasury` | `0.0.11737967` | Swaps HBAR for USDC on SaucerSwap behind five guardrails. |
| `orchestrator` (optional) | `orchestrator` | `0.0.11726560` | Operator that opens coalitions and logs settlement. It signs HCS messages under this name; no agent looks it up. |

Optional on every subname: `url` = `https://github.com/25Pradnyesh/PACT`.

The agents refuse to run if `pact.hedera` does not match the account in `.env`, so copy the IDs exactly.

## 4. Check

```powershell
pnpm gate ens
```

Every line should show `✓`. The next `pnpm scenario …` run then prints `🟢 ENS` instead of `🟡 env`.
