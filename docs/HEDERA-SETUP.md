# Get your Hedera testnet key: step by step (about 10 min)

You need **one** Hedera testnet account, called the **operator**. It's the "bank" that creates and funds the 6 PACT agent accounts. Testnet HBAR is free and worth nothing, so nothing here costs real money.

> 🔐 **Safety rules:**
> - Your private key is like a password. Paste it **only** into `D:\PACT\.env` (git ignores this file, so it never goes to GitHub).
> - Never paste it into chat, Discord, a website form, or any AI, including me.
> - It's a *testnet* key, but build the habit now.

---

## Step 1: Create the account on the Hedera Portal

1. Go to **https://portal.hedera.com** and sign up with your email. It's free.
2. After logging in, make sure the network selector (top of the page) says **Testnet**.
3. Create an account and choose the key type **ECDSA**.
   - **Why ECDSA?** It's the same key type MetaMask and Ethereum use, so the same key works with both the Hedera SDK and EVM tools like viem and Hardhat. The other type (ED25519) won't work with our EVM code.
4. The portal now shows your account details. Copy two things:

| Portal field | Looks like | Goes into `.env` as |
|---|---|---|
| **Account ID** | `0.0.5123456` | `HEDERA_OPERATOR_ID` |
| **HEX Encoded Private Key** | `0x` + 64 hex characters (sometimes without `0x`) | `HEDERA_OPERATOR_KEY` |

> ⚠️ The portal may show both a **DER encoded** key (a long string starting `3030…`) and a **HEX** key. **Use the HEX one.** If you only see DER, tell me and I'll convert it.

The portal usually gives a new account some testnet HBAR right away.

## Step 2: Get enough testnet HBAR (≥ 400)

PACT's setup gives the 6 agents about 380 HBAR in total.

1. Go to **https://portal.hedera.com/faucet** (or the "Faucet" link in the portal).
2. Paste your Account ID and request HBAR. You can usually request again after a cooldown.
3. Check your balance at **https://hashscan.io/testnet/account/0.0.YOUR_ID**.

## Step 3: Put the values in `.env`

In **PowerShell**, from `D:\PACT`:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

> ⚠️ Run this **once**. After `pnpm gate hedera`, `.env` holds the 6 generated agent keys. Copying over it wipes them, and those accounts (with their HBAR) are lost. Scripts also append every value they write to `.env.history` (git-ignored) as a backup.
>
> When pasting the key, check it starts with `0x`. A missing `0` gives `invalid private key … got object`.

```powershell
notepad .env
```

Fill in exactly these two lines. Leave everything else as it is; the scripts fill the rest automatically.

```
HEDERA_OPERATOR_ID=0.0.5123456
HEDERA_OPERATOR_KEY=0xabc123...your64hexchars
```

Save and close Notepad.

## Step 4: Tell Claude "keys are in"

I'll then run these, and you just watch:

```powershell
pnpm gate hedera                                  # checks the key, creates 6 agent accounts + HCS topic
pnpm --filter @pact/contracts deploy:hedera       # deploys PactEscrow
pnpm scenario success                             # the first real coalition on testnet
```

Each step prints HashScan links, so you can click through and see the real transactions.

---

## Later today: ENS names (B4), about 15 min

You need **Sepolia** test ETH plus testnet USDC (ENSv2 charges `.eth` registration in stablecoins on Sepolia).

1. **Get Sepolia ETH:** search "Sepolia faucet" (Google Cloud Web3 faucet or Alchemy). Send it to your MetaMask address.
2. **Get Sepolia USDC:** Circle's faucet at **https://faucet.circle.com**. Pick Ethereum Sepolia.
3. Open **https://app.ens.domains**, switch MetaMask to **Sepolia**, and register a name (e.g. `pactdemo.eth`, or any free name; then tell me which).
4. I'll give you a table of 6 subnames and their text records to create. That takes about 10 minutes of clicking.

## Troubleshooting

| You see | Means | Fix |
|---|---|---|
| `key … derives 0x… but account evm_address is none` | You created an **ED25519** account | Create a new **ECDSA** account in the portal |
| `operator needs ≥ N HBAR` | Not enough testnet HBAR | Use the faucet again |
| `Missing env HEDERA_OPERATOR_ID` | `.env` not saved, or in the wrong folder | It must be `D:\PACT\.env` |
| `INVALID_SIGNATURE` | Wrong key for that account, or you pasted the DER key | Use the **HEX** key from the same account |
