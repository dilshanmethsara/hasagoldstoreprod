import { useState, useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ShieldCheck,
  Check,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  CheckCircle2,
  UserCheck,
  Loader2,
  Gem,
  Zap,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { CatalogGame, ProductDoc } from "@/lib/firestore-schema";
import type { PaymentMethodConfig } from "@/lib/firestore-schema";
import { DEFAULT_PAYMENT_METHODS, methodRequiresProof } from "@/lib/payment-methods";
import { useAccount } from "./account-context";
import { verifyFreeFirePlayerApi, verifyBloodStrikePlayerApi } from "@/lib/api-client";
import { getFirebaseAuth } from "@/lib/firebase";
import { fetchStoreSettings } from "@/lib/firestore";
import { PRODUCT_CATEGORIES, getCategoriesForGame } from "@/lib/firestore-schema";
import ezcashLogo from "@/assets/ezcash.jfif";
import weeklyMembershipArtwork from "@/assets/Neon Free Fire Weekly Membership Crate.png";
import weeklyLiteMembershipArtwork from "@/assets/weeklylite.png";
import diamondPackageArtwork from "@/assets/diamondimg-transparent.png";
import monthlyMembershipArtwork from "@/assets/monthly-transparent.png";

interface GameTopUpOrderProps {
  game: CatalogGame;
  products: ProductDoc[] | undefined;
  productsLoading: boolean;
  productsError: boolean;
  retryProducts: () => void;
}

function usePaymentMethods(): {
  methods: PaymentMethodConfig[];
  loading: boolean;
  error: string | null;
} {
  const [methods, setMethods] = useState<PaymentMethodConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await fetchStoreSettings();
        if (!mounted) return;
        setMethods(s?.paymentMethods ?? DEFAULT_PAYMENT_METHODS.map((method) => ({ ...method })));
      } catch (cause) {
        if (!mounted) return;
        setError(cause instanceof Error ? cause.message : "Payment methods could not be loaded.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);
  return { methods, loading, error };
}

export function GameTopUpOrder({
  game,
  products,
  productsLoading,
  productsError,
  retryProducts,
}: GameTopUpOrderProps) {
  const navigate = useNavigate();
  const { user } = useAccount();

  const servers = game.serverOptions;
  const [server, setServer] = useState<string>(servers[0] ?? "");

  const [playerId, setPlayerId] = useState("");
  const [validatedPlayerId, setValidatedPlayerId] = useState<string | null>(null);
  const [freeFireLookup, setFreeFireLookup] = useState<
    | { status: "idle" }
    | { status: "loading" }
    | { status: "verified"; name: string; region: string; source: "live" | "saved" }
    | { status: "unavailable" }
    | { status: "error"; message: string }
  >({ status: "idle" });
  const lookupAttempt = useRef(0);
  const isFreeFire = game.id === "free-fire";
  const isBloodStrike = game.id === "blood-strike";
  const supportsPlayerLookup = isFreeFire || isBloodStrike;

  const [helpOpen, setHelpOpen] = useState(false);
  const [cartByProduct, setCartByProduct] = useState<Record<string, number>>({});
  const [cartInitializedForGame, setCartInitializedForGame] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("wallet");
  // Warning popup shown when a customer picks a method that has a banner enabled.
  const [warningOpen, setWarningOpen] = useState(false);
  const [warningMethod, setWarningMethod] = useState<PaymentMethodConfig | null>(null);

  // Prefer Firestore-configured payment methods when available (admin can pause/edit them).
  const {
    methods: paymentMethods,
    loading: paymentMethodsLoading,
    error: paymentMethodsError,
  } = usePaymentMethods();

  // Pre-select the default popular tier once when products load for a game,
  // while letting users toggle multiple packages in/out of their cart freely.
  useEffect(() => {
    if (products && products.length > 0 && cartInitializedForGame !== game.id) {
      const defaultProd = products[2] ?? products[0];
      if (defaultProd) {
        setCartByProduct({ [defaultProd.id]: 1 });
      }
      setCartInitializedForGame(game.id);
    }
  }, [products, game.id, cartInitializedForGame]);

  const cartEntries = (products ?? [])
    .filter((p) => (cartByProduct[p.id] ?? 0) > 0)
    .map((p) => ({
      product: p,
      quantity: Math.max(1, Math.min(20, cartByProduct[p.id] ?? 1)),
    }));
  const totalCartUnits = cartEntries.reduce((sum, entry) => sum + entry.quantity, 0);
  const totalPricePkr = cartEntries.reduce(
    (sum, entry) => sum + entry.product.pricePkr * entry.quantity,
    0,
  );
  const totalOriginalPkr = cartEntries.reduce((sum, entry) => {
    const orig = entry.product.originalPricePkr;
    const unitOrig = orig && orig > entry.product.pricePkr ? orig : entry.product.pricePkr;
    return sum + unitOrig * entry.quantity;
  }, 0);
  const totalSavingsPkr = Math.max(0, totalOriginalPkr - totalPricePkr);

  function toggleProductInCart(productId: string) {
    setCartByProduct((prev) => {
      const next = { ...prev };
      if ((next[productId] ?? 0) > 0) {
        delete next[productId];
      } else {
        next[productId] = 1;
      }
      return next;
    });
  }

  function updateCartQuantity(productId: string, delta: number) {
    setCartByProduct((prev) => {
      const current = prev[productId] ?? 0;
      const nextQty = current + delta;
      const next = { ...prev };
      if (nextQty <= 0) {
        delete next[productId];
      } else {
        next[productId] = Math.min(20, nextQty);
      }
      return next;
    });
  }

  function removeFromCart(productId: string) {
    setCartByProduct((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  }

  const defaultCategory =
    game.id === "blood-strike" ? "gold" : game.id === "pubg-mobile" ? "uc" : "diamonds";
  const gameCategories = getCategoriesForGame(game.id);
  const productCategoryGroups = gameCategories
    .map((category) => ({
      ...category,
      products:
        products?.filter((product) => (product.category ?? defaultCategory) === category.id) ?? [],
    }))
    .filter((category) => category.products.length > 0);
  const pricePkrLabel = cartEntries.length > 0 ? `Rs. ${totalPricePkr.toLocaleString()}` : "—";

  useEffect(() => {
    lookupAttempt.current += 1;
    setPlayerId("");
    setValidatedPlayerId(null);
    setFreeFireLookup({ status: "idle" });
    setCartByProduct({});
    setCartInitializedForGame(null);
    setServer(servers[0] ?? "");
  }, [game.id, servers]);

  async function handleVerify() {
    const trimmed = playerId.trim();
    if (!trimmed) {
      toast.error("Player ID required", {
        description: "Enter your UID first.",
      });
      return;
    }
    if (supportsPlayerLookup) {
      if (isFreeFire && !/^\d{6,15}$/.test(trimmed)) {
        setFreeFireLookup({
          status: "error",
          message: "Free Fire Player IDs must contain 6 to 15 digits.",
        });
        setValidatedPlayerId(null);
        return;
      }
      const currentUser = getFirebaseAuth().currentUser;
      if (!currentUser) {
        setFreeFireLookup({
          status: "error",
          message: `Sign in before verifying a ${game.name} Player ID.`,
        });
        return;
      }
      setFreeFireLookup({ status: "loading" });
      setValidatedPlayerId(null);
      const attempt = ++lookupAttempt.current;
      try {
        const result = isFreeFire
          ? await verifyFreeFirePlayerApi(trimmed)
          : await verifyBloodStrikePlayerApi(trimmed, server || undefined);
        if (lookupAttempt.current !== attempt) return;
        if (result.status === "unavailable") {
          setFreeFireLookup({ status: "unavailable" });
          setValidatedPlayerId(trimmed);
          return;
        }
        // Only Free Fire reports where the name came from; Blood Strike does not.
        const sourceValue =
          "source" in result ? (result as { source?: unknown }).source : undefined;
        setFreeFireLookup({
          status: "verified",
          name: result.name ?? "",
          region: result.region ?? "",
          source: sourceValue === "saved" ? "saved" : "live",
        });
        setValidatedPlayerId(trimmed);
      } catch (cause) {
        if (lookupAttempt.current !== attempt) return;
        const message =
          cause instanceof Error ? cause.message : `${game.name} Player ID could not be verified.`;
        setFreeFireLookup({ status: "error", message });
        toast.error("Player ID verification failed", { description: message });
      }
      return;
    }
    if (trimmed.length < 5) {
      toast.error("Player ID too short", {
        description: "Use at least 5 characters, then try verify again.",
      });
      return;
    }

    setValidatedPlayerId(trimmed);
    toast.info("Format accepted only. This Player ID has not been verified with game servers.");
  }
  const activePaymentMethods = paymentMethods
    .filter((method) => method.active)
    .filter(
      (method) => !method.games || method.games.length === 0 || method.games.includes(game.id),
    );
  const selectedPayment =
    activePaymentMethods.find((method) => method.id === paymentMethod) ?? activePaymentMethods[0];

  useEffect(() => {
    if (!paymentMethodsLoading && selectedPayment && selectedPayment.id !== paymentMethod) {
      setPaymentMethod(selectedPayment.id);
    }
  }, [paymentMethod, paymentMethodsLoading, selectedPayment]);

  /**
   * Selecting a payment method shows the admin-configured warning popup when
   * that method has `warningEnabled` and some text to display. The method still
   * becomes selected underneath, so dismissing the popup needs no extra work.
   */
  function selectPaymentMethod(method: PaymentMethodConfig) {
    setPaymentMethod(method.id);
    const title = method.warningTitle?.trim() ?? "";
    const message = method.warningMessage?.trim() ?? "";
    if (method.id !== "wallet" && method.warningEnabled === true && (title || message)) {
      setWarningMethod(method);
      setWarningOpen(true);
    }
  }

  function handlePlaceOrder() {
    if (paymentMethodsError) {
      toast.error("Payment methods unavailable", { description: paymentMethodsError });
      return;
    }
    if (paymentMethodsLoading || !selectedPayment) {
      toast.error("No payment method is currently available.");
      return;
    }
    if (cartEntries.length === 0) {
      toast.error("Your cart is empty", {
        description: "Select at least one top-up package to continue.",
      });
      return;
    }
    const trimmed = playerId.trim();
    if (!trimmed || (isFreeFire ? !/^\d{6,15}$/.test(trimmed) : trimmed.length < 5)) {
      toast.error("Player ID required", {
        description: isFreeFire
          ? "Enter a 6 to 15 digit Free Fire Player ID."
          : "Enter a valid UID to create an unpaid order.",
      });
      const inputEl = document.getElementById("player-id-input");
      inputEl?.focus();
      inputEl?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (isBloodStrike && validatedPlayerId !== trimmed) {
      toast.error("Verify your Blood Strike Player ID first.");
      return;
    }
    const itemsParam = cartEntries
      .map((entry) => `${entry.product.id}:${entry.quantity}`)
      .join(",");
    navigate({
      to: "/checkout",
      search: {
        game: game.id,
        productId: cartEntries[0].product.id,
        qty: cartEntries[0].quantity,
        items: itemsParam,
        uid: trimmed,
        server,
        method: selectedPayment.id,
      },
    });
  }

  return (
    <div className="topup-order-container">
      <div className="topup-info-strip">
        <div className="topup-info-item">
          {freeFireLookup.status === "verified" ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>
            {supportsPlayerLookup
              ? freeFireLookup.status === "verified"
                ? `${game.name} ID lookup completed`
                : freeFireLookup.status === "unavailable"
                  ? "Lookup temporarily unavailable"
                  : `Verify ${game.name} Player ID`
              : "Player ID is not verified"}
          </span>
        </div>
        <div className="topup-info-item">
          <CheckCircle2 size={16} />
          <span>Live catalog packages</span>
        </div>
        <div className="topup-info-item">
          <AlertCircle size={16} />
          <span>eZ Cash receipt review required</span>
        </div>
      </div>

      {isFreeFire && (
        <a
          className="topup-powered-by"
          href="https://wa.me/9477534204"
          target="_blank"
          rel="noopener noreferrer"
          title="Chat with Pathum Topup Store on WhatsApp"
        >
          <span className="topup-powered-by-glow" aria-hidden="true" />
          <span className="topup-powered-by-icon" aria-hidden="true">
            <Zap size={15} strokeWidth={2.4} />
          </span>
          <span className="topup-powered-by-copy">
            <span className="topup-powered-by-kicker">Free Fire top-ups</span>
            <span className="topup-powered-by-text">
              Powered by <strong>Pathum Topup Store</strong>
            </span>
          </span>
          <span className="topup-powered-by-badge" aria-hidden="true">
            <ShieldCheck size={12} strokeWidth={2.6} />
            Provider
          </span>
        </a>
      )}

      <div className="topup-grid-layout">
        <div className="topup-steps-flow">
          <section className="topup-step-box" aria-labelledby="step1-title">
            <div className="topup-step-header">
              <div className="topup-step-title">
                <span className="topup-step-number">1</span>
                <div>
                  <h2 id="step1-title">Player ID</h2>
                  <p>
                    {isFreeFire
                      ? "Enter your Free Fire UID. Live name lookup is optional; double-check the ID before ordering."
                      : isBloodStrike
                        ? "Enter your Blood Strike Player ID and verify it with Shop2Topup before continuing."
                        : `Enter your ${game.name} UID. This game does not support live Player ID lookup yet.`}
                  </p>
                </div>
              </div>
              <button type="button" className="id-guide-btn" onClick={() => setHelpOpen(true)}>
                <HelpCircle size={14} /> Where is my ID?
              </button>
            </div>

            <div className="player-id-section">
              <div className="player-id-input-wrapper">
                <div
                  className={`id-input-group${freeFireLookup.status === "loading" ? " is-loading" : ""
                    }${freeFireLookup.status === "error" ? " is-error" : ""}${freeFireLookup.status === "verified" ? " is-verified" : ""
                    }`}
                >
                  <span className="id-icon-prefix">
                    {freeFireLookup.status === "loading" ? (
                      <Loader2 className="loading-spin" size={18} />
                    ) : validatedPlayerId ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <UserCheck size={18} />
                    )}
                  </span>
                  <input
                    id="player-id-input"
                    type="text"
                    placeholder={`${game.name} UID / Character ID`}
                    inputMode={isFreeFire ? "numeric" : undefined}
                    maxLength={isFreeFire ? 15 : undefined}
                    value={playerId}
                    onChange={(e) => {
                      lookupAttempt.current += 1;
                      setPlayerId(e.target.value);
                      setValidatedPlayerId(null);
                      setFreeFireLookup({ status: "idle" });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleVerify();
                      }
                    }}
                  />
                  <div className="id-verify-action">
                    <Button
                      size="sm"
                      onClick={() => void handleVerify()}
                      disabled={!playerId.trim() || freeFireLookup.status === "loading"}
                    >
                      {freeFireLookup.status === "loading" ? (
                        <>
                          <Loader2 className="loading-spin" size={14} /> Looking up…
                        </>
                      ) : supportsPlayerLookup ? (
                        <>
                          <Check size={14} /> Verify Player ID
                        </>
                      ) : validatedPlayerId ? (
                        <>
                          <Check size={14} /> Re-check format
                        </>
                      ) : (
                        <>
                          <Check size={14} /> Check format
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {servers.length > 0 ? (
                  <div className="server-select-wrapper">
                    <label className="server-select-label">Server</label>
                    <div className="server-select-box">
                      <select
                        value={server}
                        onChange={(e) => {
                          lookupAttempt.current += 1;
                          setServer(e.target.value);
                          if (isBloodStrike) {
                            setValidatedPlayerId(null);
                            setFreeFireLookup({ status: "idle" });
                          }
                        }}
                        aria-label="Select game server"
                      >
                        {servers.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="server-info-box">
                    <AlertCircle size={16} className="server-info-icon" />
                    <div className="server-info-content">
                      <span className="server-info-title">Server not required</span>
                      <span className="server-info-desc">
                        Server choices are not configured for this game. No server will be recorded.
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {freeFireLookup.status === "verified" && (
                <div className="player-lookup-result is-success" role="status">
                  <div className="lookup-result-icon">
                    <CheckCircle2 size={20} />
                  </div>
                  <div className="lookup-result-content">
                    <span className="lookup-result-name">{freeFireLookup.name}</span>
                    <span className="lookup-result-meta">
                      {game.name} player verified
                      {freeFireLookup.region ? ` · Region ${freeFireLookup.region}` : ""}
                      {freeFireLookup.source === "saved" ? " · Name from saved records" : ""}
                    </span>
                  </div>
                </div>
              )}
              {freeFireLookup.status === "unavailable" && (
                <div className="player-lookup-result is-warning" role="status">
                  <div className="lookup-result-icon">
                    <AlertCircle size={20} />
                  </div>
                  <div className="lookup-result-content">
                    <span className="lookup-result-name">Lookup temporarily unavailable</span>
                    <span className="lookup-result-meta">
                      The player lookup service could not check this ID right now. You may continue,
                      but double-check your Player ID carefully.
                    </span>
                  </div>
                </div>
              )}
              {freeFireLookup.status === "error" && (
                <div className="player-lookup-error" role="alert">
                  <AlertCircle size={16} />
                  <span>{freeFireLookup.message}</span>
                </div>
              )}

              <div className="id-support-row">
                {user?.players?.[game.id] && (
                  <div className="id-demo-chips">
                    <span className="id-chip-label">Saved Player ID</span>
                    <button
                      type="button"
                      className="id-chip-btn"
                      onClick={() => {
                        const saved = user.players?.[game.id];
                        if (saved) {
                          setPlayerId(saved);
                          setValidatedPlayerId(null);
                          setFreeFireLookup({ status: "idle" });
                        }
                      }}
                    >
                      Saved · {user.players[game.id]}
                    </button>
                  </div>
                )}
              </div>

              {validatedPlayerId && !supportsPlayerLookup && (
                <p className="form-hint" role="status">
                  Format accepted only; the Player ID has not been checked with the game publisher.
                </p>
              )}
            </div>
          </section>

          <section className="topup-step-box" aria-labelledby="step2-title">
            <div className="topup-step-header">
              <div className="topup-step-title">
                <span className="topup-step-number">2</span>
                <div>
                  <h2 id="step2-title">Choose your package</h2>
                  <p>Choose a package from the current store catalog.</p>
                </div>
              </div>
            </div>

            <div className="topup-package-content">
              {productsLoading ? (
                <p className="form-hint" style={{ gridColumn: "1 / -1" }}>
                  Loading packages…
                </p>
              ) : productsError ? (
                <div className="empty-state" role="alert" style={{ gridColumn: "1 / -1" }}>
                  <p>Packages could not be loaded.</p>
                  <Button variant="outline" onClick={retryProducts}>
                    Try again
                  </Button>
                </div>
              ) : !products || products.length === 0 ? (
                <p className="form-hint" style={{ gridColumn: "1 / -1" }}>
                  No packages available for this game yet.
                </p>
              ) : (
                <div className="topup-package-categories">
                  {productCategoryGroups.map((category) => (
                    <section className="topup-package-category" key={category.id}>
                      <header className="topup-package-category-head">
                        <h3>{category.label}</h3>
                        <span className="topup-package-category-count">
                          {category.products.length}{" "}
                          {category.products.length === 1 ? "package" : "packages"}
                        </span>
                      </header>
                      <div className="topup-package-grid">
                        {category.products.map((product) => {
                          const cardQty = cartByProduct[product.id] ?? 0;
                          const isSelected = cardQty > 0;
                          const hasCustomImage = Boolean(product.imageUrl?.trim());
                          const isWeeklyMembership =
                            game.id === "free-fire" &&
                            category.id === "memberships" &&
                            /weekly/i.test(`${product.name} ${product.id}`) &&
                            !/lite/i.test(`${product.name} ${product.id}`);
                          const isWeeklyLiteMembership =
                            game.id === "free-fire" &&
                            category.id === "memberships" &&
                            /weekly[\s_-]*lite|lite[\s_-]*weekly/i.test(
                              `${product.name} ${product.id}`,
                            );
                          const isMonthlyMembership =
                            game.id === "free-fire" &&
                            category.id === "memberships" &&
                            /monthly|month/i.test(`${product.name} ${product.id}`);
                          const isDiamondPackage = category.id === "diamonds";
                          const hasArtwork =
                            hasCustomImage ||
                            isWeeklyMembership ||
                            isWeeklyLiteMembership ||
                            isMonthlyMembership ||
                            isDiamondPackage;
                          const origPrice = product.originalPricePkr;
                          const hasDiscount =
                            typeof origPrice === "number" && origPrice > product.pricePkr && product.pricePkr > 0;
                          const discountPercent = hasDiscount
                            ? Math.round(((origPrice - product.pricePkr) / origPrice) * 100)
                            : 0;
                          const showDiscount = hasDiscount && discountPercent >= 1;
                          const qtyMultiplier = Math.max(1, cardQty);
                          const savingsAmount = showDiscount
                            ? (origPrice - product.pricePkr) * qtyMultiplier
                            : 0;
                          return (
                            <div
                              key={product.id}
                              role="button"
                              tabIndex={0}
                              className={`topup-package-card ${isSelected ? "is-selected" : ""} ${showDiscount ? "has-discount" : ""}`}
                              onClick={() => toggleProductInCart(product.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleProductInCart(product.id);
                                }
                              }}
                              aria-pressed={isSelected}
                            >
                              <span className="package-card-media">
                                <span className="package-card-badges">
                                  {showDiscount && (
                                    <span className="package-badge-tag is-discount">
                                      -{discountPercent}% OFF
                                    </span>
                                  )}
                                  {product.isPopular && (
                                    <span className="package-badge-tag is-popular">Popular</span>
                                  )}
                                  {product.isBestValue && (
                                    <span className="package-badge-tag is-value">Best value</span>
                                  )}
                                  {product.isVip && (
                                    <span className="package-badge-tag is-vip">Mega pack</span>
                                  )}
                                </span>
                                {hasArtwork ? (
                                  <img
                                    className="topup-package-artwork"
                                    src={
                                      product.imageUrl?.trim()
                                        ? product.imageUrl.trim()
                                        : isWeeklyLiteMembership
                                          ? weeklyLiteMembershipArtwork
                                          : isWeeklyMembership
                                            ? weeklyMembershipArtwork
                                            : isMonthlyMembership
                                              ? monthlyMembershipArtwork
                                              : diamondPackageArtwork
                                    }
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                  />
                                ) : (
                                  <Gem
                                    className="package-card-placeholder"
                                    size={30}
                                    aria-hidden="true"
                                  />
                                )}
                                <span className="package-select-indicator" aria-hidden="true">
                                  <Check size={12} strokeWidth={3} />
                                </span>
                              </span>
                              <span className="package-card-body">
                                <span className="package-amount-title">
                                  {product.name ||
                                    `${product.amount.toLocaleString()} ${product.unitLabel || game.currency}`}
                                </span>
                              </span>
                              <span className="package-price-row">
                                <span className="package-price-stack">
                                  {showDiscount && (
                                    <span className="package-price-discount-meta">
                                      <del className="package-price-original">
                                        Rs. {(origPrice * qtyMultiplier).toLocaleString()}
                                      </del>
                                      <span className="package-save-pill">
                                        Save Rs. {savingsAmount.toLocaleString()}
                                      </span>
                                    </span>
                                  )}
                                  <span className="package-price-main">
                                    Rs. {(product.pricePkr * qtyMultiplier).toLocaleString()}
                                  </span>
                                </span>
                                <span
                                  className="package-card-qty"
                                  role="group"
                                  aria-label={`Quantity for ${product.name}`}
                                  onClick={(e) => e.stopPropagation()}
                                  onKeyDown={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    className="package-qty-btn"
                                    onClick={() => updateCartQuantity(product.id, -1)}
                                    disabled={cardQty <= 0}
                                    aria-label="Decrease package quantity"
                                  >
                                    <Minus size={11} />
                                  </button>
                                  <span className="package-qty-val">{cardQty}</span>
                                  <button
                                    type="button"
                                    className="package-qty-btn"
                                    onClick={() => updateCartQuantity(product.id, 1)}
                                    disabled={cardQty >= 20}
                                    aria-label="Increase package quantity"
                                  >
                                    <Plus size={11} />
                                  </button>
                                </span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="topup-step-box" aria-labelledby="step3-title">
            <div className="topup-step-header">
              <div className="topup-step-title">
                <span className="topup-step-number">3</span>
                <div>
                  <h2 id="step3-title">Payment method</h2>
                  <p>Select how you would like to continue at checkout.</p>
                </div>
              </div>
            </div>

            <div className="payment-selector-grid">
              {paymentMethodsLoading ? (
                <p role="status">Loading available payment methods…</p>
              ) : paymentMethodsError ? (
                <p className="admin-error-banner" role="alert">
                  {paymentMethodsError}
                </p>
              ) : activePaymentMethods.length === 0 ? (
                <p role="status">No payment methods are currently available.</p>
              ) : (
                activePaymentMethods.map((method) => {
                  const isSelected = paymentMethod === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      className={`payment-method-card ${isSelected ? "is-selected" : ""}`}
                      onClick={() => selectPaymentMethod(method)}
                      aria-pressed={isSelected}
                    >
                      <div className="payment-card-left">
                        {method.logoUrl ? (
                          <div className="payment-logo-wrapper">
                            <img src={method.logoUrl} alt={method.name} className="payment-logo" />
                          </div>
                        ) : method.id === "ezcash" ? (
                          <div className="payment-logo-wrapper">
                            <img src={ezcashLogo} alt="eZ Cash" className="payment-logo" />
                          </div>
                        ) : (
                          <div className="payment-brand-badge">{method.short}</div>
                        )}
                        <div>
                          <div className="payment-name">{method.name}</div>
                          <div className="payment-sub">{method.sub}</div>
                          {method.id !== "wallet" && (
                            <div
                              className={`payment-receipt-hint ${methodRequiresProof(method) ? "is-required" : "is-not-required"
                                }`}
                            >
                              {methodRequiresProof(method)
                                ? "Receipt required"
                                : "No receipt needed"}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="payment-check-circle">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section className="topup-step-box" aria-labelledby="step4-title">
            <div className="topup-step-header">
              <div className="topup-step-title">
                <span className="topup-step-number">4</span>
                <div>
                  <h2 id="step4-title">Receipt contact</h2>
                  <p>Order updates are available in your dashboard.</p>
                </div>
              </div>
            </div>

            <div className="topup-receipt-note">
              <span className="topup-receipt-icon" aria-hidden="true">
                <CheckCircle2 size={17} />
              </span>
              <div className="topup-receipt-copy">
                <strong>Track your order in the dashboard</strong>
                <span>
                  Track payment review and provider or team fulfillment status after checkout.
                </span>
              </div>
            </div>
          </section>
        </div>

        <aside className="topup-summary-sidebar">
          <div className="order-summary-card">
            <div className="summary-header">
              <div className="summary-header-row">
                <h3>Your Cart</h3>
                <span className="summary-cart-badge">
                  <ShoppingCart size={12} /> {totalCartUnits}{" "}
                  {totalCartUnits === 1 ? "item" : "items"}
                </span>
              </div>
              <p>Select multiple packages &amp; quantities</p>
            </div>

            <div className="summary-items-list">
              <div className="summary-row">
                <span className="summary-row-label">Game</span>
                <span className="summary-row-val">{game.name}</span>
              </div>
              <div className="summary-row">
                <span className="summary-row-label">Player ID</span>
                <span className="summary-row-val">
                  <span className="summary-muted">{playerId || "Not entered"}</span>
                </span>
              </div>
              <div className="summary-row">
                <span className="summary-row-label">Server</span>
                <span className="summary-row-val">{server}</span>
              </div>
              <div className="summary-row">
                <span className="summary-row-label">Payment</span>
                <span className="summary-row-val">{selectedPayment?.name ?? "Unavailable"}</span>
              </div>
            </div>

            <div className="summary-cart-list">
              {cartEntries.length === 0 ? (
                <p className="summary-cart-empty">
                  Tap any package card on the left to add it to your cart.
                </p>
              ) : (
                cartEntries.map(({ product, quantity }) => (
                  <div key={product.id} className="summary-cart-item">
                    <div className="summary-cart-item-info">
                      <span className="summary-cart-item-name">
                        {product.name ||
                          `${product.amount.toLocaleString()} ${product.unitLabel || game.currency}`}
                      </span>
                      <span className="summary-cart-item-price">
                        {typeof product.originalPricePkr === "number" &&
                          product.originalPricePkr > product.pricePkr && (
                            <del className="summary-cart-item-original">
                              Rs. {(product.originalPricePkr * quantity).toLocaleString()}
                            </del>
                          )}
                        Rs. {(product.pricePkr * quantity).toLocaleString()}
                      </span>
                    </div>
                    <div className="summary-cart-item-actions">
                      <div
                        className="qty-stepper"
                        role="group"
                        aria-label={`Quantity for ${product.name}`}
                      >
                        <button
                          type="button"
                          className="qty-stepper-btn"
                          onClick={() => updateCartQuantity(product.id, -1)}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="qty-stepper-val">{quantity}</span>
                        <button
                          type="button"
                          className="qty-stepper-btn"
                          onClick={() => updateCartQuantity(product.id, 1)}
                          disabled={quantity >= 20}
                          aria-label="Increase quantity"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="summary-cart-remove"
                        onClick={() => removeFromCart(product.id)}
                        aria-label={`Remove ${product.name}`}
                        title="Remove"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="summary-total-divider">
              {totalSavingsPkr > 0 && (
                <div className="summary-savings-banner">
                  <span>Discount applied</span>
                  <strong>You save Rs. {totalSavingsPkr.toLocaleString()}</strong>
                </div>
              )}
              <div className="summary-total-row">
                <div>
                  <div className="summary-total-label">Total</div>
                  <div className="summary-total-note">Catalog price</div>
                </div>
                <div className="summary-total-amount">{pricePkrLabel}</div>
              </div>

              <Button
                className="instant-order-cta-btn"
                onClick={handlePlaceOrder}
                disabled={paymentMethodsLoading || Boolean(paymentMethodsError) || !selectedPayment}
              >
                Continue to checkout
                <ArrowRight size={16} />
              </Button>

              {(!validatedPlayerId || freeFireLookup.status === "error") &&
                freeFireLookup.status !== "unavailable" && (
                  <div className="id-required-warning">
                    <AlertCircle size={15} />
                    <span>
                      {isFreeFire
                        ? "This Player ID has not been verified. Double-check it carefully before continuing."
                        : isBloodStrike
                          ? "Verify the Blood Strike Player ID before continuing."
                          : "This game does not support live ID lookup. Check the Player ID in-game before continuing."}
                    </span>
                  </div>
                )}

              <div className="summary-assurance">
                <span>
                  <ShieldCheck size={13} /> Order remains unpaid
                </span>
                <span>
                  <AlertCircle size={13} /> Payment review and fulfillment status vary by method and
                  game
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="topup-help-dialog">
          <DialogTitle>
            <HelpCircle size={18} />
            Finding your {game.name} Player ID
          </DialogTitle>
          <DialogDescription>Three quick steps inside the game app:</DialogDescription>

          <ol className="topup-help-steps">
            <li>
              <strong>Open your profile</strong>
              <p>Tap your avatar in the lobby to open the profile screen.</p>
            </li>
            <li>
              <strong>Locate the Player ID</strong>
              <p>Your Player ID is shown in your in-game profile. The exact steps vary by game.</p>
            </li>
            <li>
              <strong>Copy the ID</strong>
              <p>Use the copy icon next to the ID, then paste it into the field above.</p>
            </li>
          </ol>

          <div className="topup-help-note">
            <ShieldCheck size={16} />
            <span>Never share your password or OTP. Only your public Player ID is needed.</span>
          </div>

          <Button onClick={() => setHelpOpen(false)}>
            Got it <Check size={16} />
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={warningOpen} onOpenChange={setWarningOpen}>
        <DialogContent className="payment-warning-dialog">
          <div className="payment-warning-hero" aria-hidden="true">
            <span className="payment-warning-halo" />
            <span className="payment-warning-icon">
              <AlertCircle size={26} strokeWidth={2.2} />
            </span>
          </div>

          <div className="payment-warning-body">
            <span className="payment-warning-eyebrow">
              {warningMethod?.name ?? "Payment method"} notice
            </span>
            <DialogTitle className="payment-warning-title">
              {warningMethod?.warningTitle?.trim() || "Please read before you pay"}
            </DialogTitle>
            <DialogDescription asChild>
              <p className="payment-warning-message">
                {warningMethod?.warningMessage?.trim() ||
                  "Check the payment details carefully before completing your payment."}
              </p>
            </DialogDescription>
          </div>

          <div className="payment-warning-actions">
            <Button className="payment-warning-confirm" onClick={() => setWarningOpen(false)}>
              Got it <Check size={16} />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
