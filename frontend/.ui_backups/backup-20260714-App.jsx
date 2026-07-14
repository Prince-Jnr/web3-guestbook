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
  const [theme, setTheme] = useState("dark");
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
    <div className={`min-h-screen transition-colors duration-300 ${themeStyles.page} ${theme === "dark" ? "modern-dark" : "modern-light"}`}>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 md:px-8 py-10">
        <ErrorToast message={error} onClose={() => setError(null)} />
        <header className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight">On-Chain Guestbook</h1>
              <p className={`${themeStyles.textMuted} text-sm mt-1`}>
                Leave a message on the blockchain. Persistent, likeable, yours forever.
              </p>
            </div>
            <button
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className={`px-4 py-2 rounded-lg transition ${themeStyles.darkToggleBtn}`}
            >
              {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
            </button>
          </div>
        </header>

        {/* Wallet + network bar */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          {!account ? (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => connectWallet(false)}
                aria-label="Connect wallet (MetaMask)"
                className={`btn-primary`}
              >
                Connect Wallet
              </button>
              {dsConnectAvailable && (
                <button
                  onClick={() => connectWallet(true)}
                  aria-label="Connect DSConnect"
                  className={`btn-secondary`}
                >
                  Connect DSConnect
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-2 rounded-lg text-sm ${themeStyles.buttonSecondary}`}>
                {account.slice(0, 6)}...{account.slice(-4)}
              </span>
              <button
                onClick={disconnectWallet}
                aria-label="Disconnect wallet"
                className={`btn-danger`}
              >
                Disconnect
              </button>
            </div>
          )}

          <div className="flex gap-2">
            {Object.entries(NETWORKS).map(([key, net]) => (
              <button
                key={key}
                onClick={() => switchToNetwork(key)}
                aria-label={`Switch to ${net.name}`}
                className={`network-btn ${activeNetwork === key ? "bg-emerald-600 text-white" : themeStyles.networkButton}`}
              >
                {net.name}
              </button>
            ))}
          </div>
        </div>

        {wrongNetwork && account && (
          <div className="mb-6 p-3 rounded-lg bg-amber-950 border border-amber-800 text-amber-200 text-sm">
            Unsupported network detected. Switch to Sepolia or Base Sepolia above.
          </div>
        )}

        

        {!contractConfigured && activeNetwork && (
          <div className={`mb-6 p-3 rounded-lg ${themeStyles.panelAlt} text-slate-300 text-sm`}>
            No contract address set for {NETWORKS[activeNetwork].name} yet. Deploy the contract
            and update <code className="text-slate-100">src/networks.js</code>.
          </div>
        )}

        {/* Post form */}
        <form onSubmit={handlePost} className="mb-8">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={280}
            rows={3}
            placeholder={account ? "Say something on-chain..." : "Connect your wallet to post"}
            disabled={!account || !contractConfigured}
            className={`w-full p-3 rounded-lg focus:border-indigo-500 outline-none resize-none disabled:opacity-50 ${themeStyles.input}`}
          />
          <div className="flex items-center justify-between mt-2">
            <span className="text-xs text-slate-500">{draft.length}/280</span>
            <button
              type="submit"
              disabled={!account || !contractConfigured || posting || !draft.trim()}
              className={`btn-primary disabled:opacity-40 disabled:pointer-events-none`}
            >
              {posting ? "Posting..." : "Post Message"}
            </button>
          </div>
        </form>

        {/* Messages list */}
        <div className="space-y-3">
          {messages.map((msg) => (
            <div key={msg.id} className={`card p-6 rounded-lg ${themeStyles.messageCard} border`}>
              <div className="flex items-center justify-between mb-2">
                <AuthorTag address={msg.author} />
                <span className={`text-xs ${themeStyles.textMuted}`}>
                  {new Date(msg.timestamp * 1000).toLocaleString()}
                </span>
              </div>
              <p className={`${themeStyles.messageText} whitespace-pre-wrap break-words`}>{msg.content}</p>
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={() => handleToggleLike(msg.id)}
                  disabled={!account || likingId === msg.id}
                  className={`text-sm px-3 py-1 rounded-full border transition disabled:opacity-40 ${
                    likedIds.has(msg.id)
                      ? "bg-pink-600/20 border-pink-500 text-pink-300"
                      : "bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {likedIds.has(msg.id) ? "♥" : "♡"} {msg.likeCount}
                </button>
              </div>
            </div>
          ))}

            