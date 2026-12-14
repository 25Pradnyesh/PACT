# ENS setup (Sepolia), task B4

The agents look each other up by ENS. Until these records exist, every run falls back to `.env` and the UI shows "From local config". The ENS prize needs them to really resolve.

## 1. What you need

- A browser wallet (MetaMask or Rabby) switched to **Sepolia**.
- Some Sepolia ETH for gas (any Sepolia faucet).
- Testnet USDC on Sepolia: ENSv2 charges `.eth` registrations in testnet stablecoins.

## 2. Recommended: the local registration utility

The ENS app's funding flow and the Explorer's smart-account bundle can fail or need a smart-account upgrade. This utility does the same job with plain MetaMask transactions, one confirmation each.

```powershell
pnpm ens:register
```

Open http://127.0.0.1:5199 in the browser where MetaMask is installed, click **Connect MetaMask**, then click **Run step N** until every step shows ✓. It:

1. Deploys your PermissionedResolver and the `pactdemo.eth` UserRegistry through the ENSv2 VerifiableFactory.
2. Commits, waits the 60 s commitment age, approves **exactly** the 1-year price (8 USDC; MockUSDC first, then Circle USDC), and registers `pactdemo.eth` with that resolver and subregistry.
3. Creates the 6 agent subnames and sets `pact.role`, `pact.hedera` and `description` on each (one transaction per agent).

About 17 transactions in all. Each one is simulated before MetaMask opens. The page only uses Sepolia (11155111), never asks for a key, and works with Smart Account turned off. It re-reads chain state every time it loads, so you can close it at any point and continue later. The commit secret is kept in this browser's localStorage, so finish the register step in the same browser within 24 hours of committing.

Then run `pnpm gate ens` (section 4).

### Manual route (ENS app)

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
