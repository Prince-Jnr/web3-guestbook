import { useEffect, useState } from "react";
import { ethers } from "ethers";
import { ENS_MAINNET_RPC } from "./networks";

const ensProvider = new ethers.JsonRpcProvider(ENS_MAINNET_RPC);

// simple in-memory cache so we don't re-resolve the same address repeatedly
const cache = new Map();

/// Resolves an address to its ENS name (and avatar, if set). Falls back to
/// the shortened address if no ENS name exists or the mainnet lookup fails.
export function useEns(address) {
  const [ens, setEns] = useState(() => cache.get(address) || null);

  useEffect(() => {
    if (!address) return;

    if (cache.has(address)) {
      setEns(cache.get(address));
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const name = await ensProvider.lookupAddress(address);
        let avatar = null;
        if (name) {
          avatar = await ensProvider.getAvatar(name).catch(() => null);
        }
        const result = { name, avatar };
        cache.set(address, result);
        if (!cancelled) setEns(result);
      } catch {
        const fallback = { name: null, avatar: null };
        cache.set(address, fallback);
        if (!cancelled) setEns(fallback);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [address]);

  return ens;
}

export function shortenAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
