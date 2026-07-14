# On-Chain Guestbook (v2)

An extended version of the original Sepolia Guestbook dApp. Same core idea —
connect a wallet, leave a message on-chain — plus five upgrades:

1. **Persistent message history** — all messages live in contract storage (`Message[]`), readable by anyone, forever.
2. **Likes** — any wallet can like/unlike a message once; counts are on-chain.
3. **ENS resolution** — authors display as `name.eth` (with avatar, if set) instead of a raw address, resolved against mainnet.
4. **Pagination** — `getMessages(offset, limit)` returns pages newest-first so the UI never has to pull the whole history at once.
5. **Multi-network support** — works on both **Sepolia** and **Base Sepolia**, with in-app chain switching (and auto-add if the network isn't in the wallet yet).

## Project structure

```
web3-guestbook/
├── contracts/
│   └── Guestbook.sol        # the contract
├── scripts/
│   └── deploy.js            # deploy to any configured network
├── test/
│   └── Guestbook.test.js    # full test suite
├── hardhat.config.js
├── .env.example
└── frontend/
    ├── src/
    │   ├── App.jsx           # main UI
    │   ├── networks.js       # network + contract address config
    │   ├── useEns.js         # ENS resolution hook
    │   ├── AuthorTag.jsx     # ENS-aware author display
    │   └── abi/Guestbook.json
    └── package.json
```

## 1. Contracts — install & test

```bash
cd web3-guestbook
npm install
npx hardhat compile
npx hardhat test
```

> Note: compilation downloads the solc 0.8.24 binary on first run, so you'll need
> normal internet access (this wasn't verifiable in the sandbox this was built in,
> since it blocks binaries.soliditylang.org — should work fine on your machine).

## 2. Deploy

Copy `.env.example` to `.env` and fill in:
- `SEPOLIA_RPC_URL` / `BASE_SEPOLIA_RPC_URL` (Alchemy, Infura, or the public Base RPC)
- `PRIVATE_KEY` — use a burner wallet funded with testnet ETH, never your main wallet

Then deploy to whichever network you want:

```bash
npx hardhat run scripts/deploy.js --network sepolia
npx hardhat run scripts/deploy.js --network baseSepolia
```

Each run prints the deployed address. Copy it into `frontend/src/networks.js`:

```js
sepolia: {
  ...
  contractAddress: "0xPasteYourAddressHere",
},
```

Do this for both networks if you want both to work in the UI.

## 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open the printed local URL, connect MetaMask, and switch between Sepolia / Base
Sepolia using the buttons in the header — the app will prompt MetaMask to switch
(or add the network if it's not already there).

## How the pieces fit together

- **Contract**: stores messages as a struct array with `likeCount` inline, plus a
  `mapping(uint256 => mapping(address => bool))` to prevent double-likes. Custom
  errors (`EmptyMessage`, `AlreadyLiked`, etc.) keep gas costs down vs `require` strings.
- **Pagination**: `getMessages(offset, limit)` walks backward from the end of the
  array so the newest messages load first — the pattern most guestbook/feed UIs want.
- **ENS**: resolved via a **separate mainnet RPC provider**, since testnets don't
  have ENS records. This runs independently of whichever testnet you're connected to.
- **Multi-network**: `networks.js` is the single source of truth for chain IDs,
  RPC URLs, and contract addresses. `wallet_switchEthereumChain` handles switching;
  falls back to `wallet_addEthereumChain` if MetaMask doesn't have the chain yet
  (this is the same fix pattern used in the original Guestbook's chain-mismatch bug).

## Known gaps / next steps

- No backend indexing — all reads go straight to the chain via `getMessages`, which
  is fine at guestbook scale but would want The Graph or similar if this grew large.
- No message editing/deletion (by design — it's a guestbook, permanence is the point).
- Contract is unaudited; fine for testnets, don't deploy to mainnet as-is without a review.
