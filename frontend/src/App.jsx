import { useCallback, useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import { NETWORKS, getNetworkByChainIdHex } from "./networks";
import GuestbookAbi from "./abi/Guestbook.json";
import AuthorTag from "./AuthorTag";
import ErrorToast from "./ErrorToast";

const PAGE_SIZE = 10;

export default function App() {
  const [account, setAccount] = useState(null);
  const [activeNetwork, setActiveNetwork] = useState(null); // key from NETWORKS, or null if unsupported
  const [wrongNetwork, setWrongNetwork] = useState(false);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [theme, setTheme] = useState("light");
  const [dsConnectAvailable, setDsConnectAvailable] = useState(false);

  const [messages, setMessages] = useState([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [likingId, setLikingId] = useState(null);
  const [likedIds, setLikedIds] = useState(new Set());
  const [error, setError] = useState(null);

  const totalLikes = useMemo(() => messages.reduce((sum, message) => sum + message.likeCount, 0), [messages]);

  const contract = useMemo(() => {
    if (!provider || !activeNetwork) return null;
    const { contractAddress } = NETWORKS[activeNetwork];
    const runner = signer || provider;
    return new ethers.Contract(contractAddress, GuestbookAbi, runner);
  }, [provider, signer, activeNetwork]);

  const readContract = useMemo(() => {
    if (!contract) return null;
    return contract;
  }, [contract]);

  const themeStyles = useMemo(() => {
    return {
      page: theme === "dark" ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900",
      panel: theme === "dark" ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200",
      panelAlt: theme === "dark" ? "bg-slate-800 border-slate-700" : "bg-slate-100 border-slate-300",
      textMuted: theme === "dark" ? "text-slate-400" : "text-slate-500",
      buttonPrimary: theme === "dark" ? "bg-indigo-600 hover:bg-indigo-500 text-white" : "bg-indigo-600 hover:bg-indigo-500 text-white",
      buttonSecondary: theme === "dark" ? "bg-slate-800 hover:bg-slate-700 text-slate-100" : "bg-slate-200 hover:bg-slate-300 text-slate-900",
      buttonDanger: theme === "dark" ? "bg-rose-600 hover:bg-rose-500 text-white" : "bg-rose-600 hover:bg-rose-500 text-white",
      darkToggleBtn: theme === "dark" ? "bg-slate-800 text-slate-100 hover:bg-slate-700" : "bg-slate-900 text-white hover:bg-slate-800",
      input: theme === "dark" ? "bg-slate-900 border-slate-800 text-slate-100 placeholder:text-slate-500" : "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400",
      messageCard: theme === "dark" ? "bg-slate-900 border-slate-800" : "bg-slate-50 border-slate-200",
      messageText: theme === "dark" ? "text-slate-200" : "text-slate-900",
      networkButton: theme === "dark" ? "bg-slate-800 hover:bg-slate-700 text-slate-300" : "bg-slate-900 hover:bg-slate-800 text-white",
    };
  }, [theme]);

  // --- Wallet + network detection ---

  const detectNetwork = useCallback(async (ethProvider) => {
    const chainIdHex = await window.ethereum.request({ method: "eth_chainId" });
    const network = getNetworkByChainIdHex(chainIdHex);
    if (network) {
      const key = Object.keys(NETWORKS).find((k) => NETWORKS[k] === network);
      setActiveNetwork(key);
      setWrongNetwork(false);
    } else {
      setActiveNetwork(null);
      setWrongNetwork(true);
    }
  }, []);

  const switchToNetwork = useCallback(async (key) => {
    setError(null);
    const network = NETWORKS[key];
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: network.chainIdHex }],
      });
    } catch (switchError) {
      // 4902 = chain not added to MetaMask yet
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: network.chainIdHex,
                chainName: network.name,
                nativeCurrency: network.nativeCurrency,
                rpcUrls: network.rpcUrls,
                blockExplorerUrls: network.blockExplorerUrls,
              },
            ],
          });
        } catch (addError) {
          setError(addError?.message || "Failed to add network.");
        }
      } else {
        setError(switchError?.message || "Failed to switch network.");
      }
    }
  }, []);

  const getDsConnectProvider = useCallback(() => {
    if (!window.ethereum) return null;
    if (window.ethereum.isDSConnect) return window.ethereum;
    if (Array.isArray(window.ethereum.providers)) {
      return window.ethereum.providers.find((p) => p.isDSConnect) || null;
    }
    return null;
  }, []);

  useEffect(() => {
    setDsConnectAvailable(Boolean(getDsConnectProvider()));
    const storedTheme = window.localStorage.getItem("guestbook-theme");
    if (storedTheme === "light" || storedTheme === "dark") {
      setTheme(storedTheme);
    }
  }, [getDsConnectProvider]);

  useEffect(() => {
    window.localStorage.setItem("guestbook-theme", theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const disconnectWallet = useCallback(() => {
    setAccount(null);
    setProvider(null);
    setSigner(null);
    setActiveNetwork(null);
    setWrongNetwork(false);
    setMessages([]);
    setOffset(0);
    setHasMore(true);
    setLikedIds(new Set());
  }, []);

  const connectWallet = useCallback(
    async (useDsConnect = false) => {
      setError(null);
      const walletProvider = useDsConnect ? getDsConnectProvider() : window.ethereum;
      if (!walletProvider) {
        setError("No wallet found. Install MetaMask or DSConnect to use this dApp.");
        return;
      }

      try {
        const accounts = await walletProvider.request({ method: "eth_requestAccounts" });
        const ethProvider = new ethers.BrowserProvider(walletProvider);
        const ethSigner = await ethProvider.getSigner();

        setAccount(accounts[0]);
        setProvider(ethProvider);
        setSigner(ethSigner);
        await detectNetwork(ethProvider);
      } catch (err) {
        setError(err?.message || "Failed to connect wallet.");
      }
    },
    [detectNetwork, getDsConnectProvider]
  );

  // React to account/network changes from MetaMask itself
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      setAccount(accounts[0] || null);
      if (!accounts[0]) {
        setSigner(null);
      }
    };

    const handleChainChanged = () => {
      // simplest reliable fix for provider/network mismatches: reload state
      window.location.reload();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, []);

  // --- Message loading (pagination) ---

  const loadMessages = useCallback(
    async (reset = false) => {
      if (!readContract) return;
      setLoadingMessages(true);
      setError(null);

      try {
        const currentOffset = reset ? 0 : offset;
        const page = await readContract.getMessages(currentOffset, PAGE_SIZE);
        const formatted = page.map((m) => ({
          id: Number(m.id),
          author: m.author,
          content: m.content,
          timestamp: Number(m.timestamp),
          likeCount: Number(m.likeCount),
        }));

        setMessages((prev) => (reset ? formatted : [...prev, ...formatted]));
        setOffset(currentOffset + formatted.length);
        setHasMore(formatted.length === PAGE_SIZE);

        if (account) {
          const likeChecks = await Promise.all(
            formatted.map((m) => readContract.didLike(m.id, account))
          );
          setLikedIds((prev) => {
            const next = new Set(prev);
            formatted.forEach((m, i) => {
              if (likeChecks[i]) next.add(m.id);
            });
            return next;
          });
        }
      } catch (err) {
        setError(err?.reason || err?.message || "Failed to load messages.");
      } finally {
        setLoadingMessages(false);
      }
    },
    [readContract, offset, account]
  );

  useEffect(() => {
    if (readContract) {
      setMessages([]);
      setOffset(0);
      setHasMore(true);
      loadMessages(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readContract]);

  // --- Actions ---

  const handlePost = async (e) => {
    e.preventDefault();
    if (!signer || !contract) return;
    if (!draft.trim()) return;
    if (draft.length > 280) {
      setError("Message must be 280 characters or fewer.");
      return;
    }

    setPosting(true);
    setError(null);
    try {
      const tx = await contract.postMessage(draft.trim());
      await tx.wait();
      setDraft("");
      await loadMessages(true);
    } catch (err) {
      setError(err?.reason || err?.message || "Failed to post message.");
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (id) => {
    if (!signer || !contract) return;
    setLikingId(id);
    setError(null);

    const alreadyLiked = likedIds.has(id);

    try {
      const tx = alreadyLiked ? await contract.unlikeMessage(id) : await contract.likeMessage(id);
      await tx.wait();

      setMessages((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, likeCount: m.likeCount + (alreadyLiked ? -1 : 1) } : m
        )
      );
      setLikedIds((prev) => {
        const next = new Set(prev);
        alreadyLiked ? next.delete(id) : next.add(id);
        return next;
      });
    } catch (err) {
      setError(err?.reason || err?.message || "Failed to update like.");
    } finally {
      setLikingId(null);
    }
  };

  const contractConfigured = activeNetwork && !NETWORKS[activeNetwork].contractAddress.startsWith("0xYOUR");

  return (
    <div className={`min-h-screen transition-colors duration-300 ${theme === "dark" ? "terminal-dark" : "terminal-light"}`}>
      <div className="max-w-3xl mx-auto px-4 py-10">
        <ErrorToast message={error} onClose={() => setError(null)} />

        <header className="mb-10 space-y-6">
          <div className="flex items-center gap-3 text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="font-mono text-xs uppercase tracking-[0.32em]">Retro Terminal</span>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-[#03101a] p-8 shadow-[0_0_60px_rgba(2,132,199,0.16)]">
            <h1 className="font-mono text-4xl font-semibold text-emerald-200">$ on-chain-guestbook</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">A console-inspired guestbook experience. Connect your wallet, choose a network, and post messages in a terminal-style UI.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="terminal-panel p-5">
              <p className="font-mono text-[0.72rem] uppercase tracking-[0.28em] text-slate-500">status</p>
              <p className="mt-3 text-3xl font-semibold text-emerald-200">{account ? "CONNECTED" : "DISCONNECTED"}</p>
              {!account && <p className="mt-2 text-sm text-slate-500">No wallet attached</p>}
            </div>
            <div className="terminal-panel p-5">
              <p className="font-mono text-[0.72rem] uppercase tracking-[0.28em] text-slate-500">chain</p>
              <p className="mt-3 text-3xl font-semibold text-emerald-200">{activeNetwork ? NETWORKS[activeNetwork].name : "NONE"}</p>
              <p className="mt-2 text-sm text-slate-500">{wrongNetwork ? "Unsupported" : "Healthy"}</p>
            </div>
          </div>
        </header>

        <section className="rounded-3xl border border-slate-800 bg-[#04111b] p-6 shadow-[0_0_60px_rgba(2,132,199,0.12)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-[0.72rem] uppercase tracking-[0.28em] text-slate-500">command</p>
              <h2 className="mt-3 text-2xl font-semibold text-emerald-200">command center</h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} className="btn-terminal">
                {theme === "dark" ? "LIGHT" : "DARK"}
              </button>
              {!account ? (
                <button onClick={() => connectWallet(false)} aria-label="Connect wallet (MetaMask)" className="btn-terminal">CONNECT</button>
              ) : (
                <button onClick={disconnectWallet} aria-label="Disconnect wallet" className="btn-terminal">DISCONNECT</button>
              )}
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {Object.entries(NETWORKS).map(([key, net]) => (
              <button
                key={key}
                onClick={() => switchToNetwork(key)}
                aria-label={`Switch to ${net.name}`}
                className={`network-btn w-full text-left ${activeNetwork === key ? "bg-slate-800 text-emerald-200" : "btn-secondary"}`}
              >
                {net.name}
              </button>
            ))}
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-3">
            <div className="terminal-card p-4">
              <p className="font-mono text-[0.72rem] uppercase tracking-[0.28em] text-slate-500">messages</p>
              <p className="mt-3 text-3xl font-semibold text-emerald-200">{messages.length}</p>
            </div>
            <div className="terminal-card p-4">
              <p className="font-mono text-[0.72rem] uppercase tracking-[0.28em] text-slate-500">reactions</p>
              <p className="mt-3 text-3xl font-semibold text-emerald-200">{totalLikes}</p>
            </div>
            <div className="terminal-card p-4">
              <p className="font-mono text-[0.72rem] uppercase tracking-[0.28em] text-slate-500">contract</p>
              <p className="mt-3 text-3xl font-semibold text-emerald-200">{contractConfigured ? "READY" : "MISSING"}</p>
            </div>
          </div>
        </section>

        <section className="mt-8 space-y-6">
          <div className="terminal-card p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[0.72rem] uppercase tracking-[0.28em] text-slate-500">compose</p>
                <h3 className="mt-2 text-xl font-semibold text-emerald-200">Write a new entry</h3>
              </div>
              <span className="text-sm text-slate-500">{draft.length}/280</span>
            </div>

            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={280}
              rows={5}
              placeholder={account ? "Type your message..." : "Connect your wallet to post"}
              disabled={!account || !contractConfigured}
              className="input-terminal"
            />

            <div className="mt-4 text-right">
              <button type="submit" onClick={handlePost} disabled={!account || !contractConfigured || posting || !draft.trim()} className="btn-terminal">
                {posting ? "SENDING..." : "SEND"}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {messages.length === 0 && !loadingMessages ? (
              <div className="terminal-card p-6 text-center text-slate-500">No logs yet. Connect and post to populate the feed.</div>
            ) : (
              messages.map((msg) => (
                <article key={msg.id} className="terminal-entry p-5">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                      <span className="font-mono">$ msg #{msg.id}</span>
                      <AuthorTag address={msg.author} />
                      <span>{new Date(msg.timestamp * 1000).toLocaleString()}</span>
                    </div>
                    <p className="font-mono text-base leading-7 text-slate-200 whitespace-pre-wrap">{msg.content}</p>
                    <div className="flex items-center justify-between gap-3">
                      <button
                        onClick={() => handleToggleLike(msg.id)}
                        disabled={!account || likingId === msg.id}
                        aria-pressed={likedIds.has(msg.id)}
                        aria-label={likedIds.has(msg.id) ? "Unlike message" : "Like message"}
                        className={`btn-terminal btn-terminal-small ${likedIds.has(msg.id) ? "like-btn-liked" : "like-btn-default"}`}
                      >
                        {likedIds.has(msg.id) ? "♥" : "♡"} {msg.likeCount}
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>

          {hasMore && messages.length > 0 && (
            <div className="text-center">
              <button
                onClick={() => loadMessages(false)}
                disabled={loadingMessages}
                className="btn-terminal px-6 py-3"
              >
                {loadingMessages ? "LOADING..." : "LOAD MORE"}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
