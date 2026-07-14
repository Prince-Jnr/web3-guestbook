// Supported networks for the Guestbook dApp.
// Fill in `contractAddress` after running `npx hardhat run scripts/deploy.js --network <name>`.
export const NETWORKS = {
  sepolia: {
    chainIdHex: "0xaa36a7", // 11155111
    chainIdDec: 11155111,
    name: "Sepolia",
    contractAddress: "0xFBE7c77a8E26721cD04341b01d4d4011D5895Bdd",
    rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
    blockExplorerUrls: ["https://sepolia.etherscan.io"],
    nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
  },
  baseSepolia: {
    chainIdHex: "0x14a34", // 84532
    chainIdDec: 84532,
    name: "Base Sepolia",
    contractAddress: "0xB9333b036Dc625Ecc533cb9EEb6d3DB8d5407f59",
    rpcUrls: ["https://sepolia.base.org"],
    blockExplorerUrls: ["https://sepolia.basescan.org"],
    nativeCurrency: { name: "Base Sepolia ETH", symbol: "ETH", decimals: 18 },
  },
};

export function getNetworkByChainIdHex(chainIdHex) {
  const normalized = chainIdHex?.toLowerCase();
  return Object.values(NETWORKS).find((n) => n.chainIdHex === normalized) || null;
}

// Mainnet RPC used ONLY for ENS name resolution — testnets don't have ENS records,
// so we resolve names/avatars against mainnet regardless of which testnet is active.
export const ENS_MAINNET_RPC = "https://eth.llamarpc.com";
