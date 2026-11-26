import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  Coins,
  Diamond,
  Gamepad2,
  Heart,
  HelpCircle,
  Home,
  Mail,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
  Wallet,
  Clock3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { faqs } from "@/lib/store-data";
import { useQuery } from "@tanstack/react-query";
import { fetchStoreFaqs, fetchStoreSettings } from "@/lib/firestore";
import { useGames } from "@/lib/firestore";
import type { CatalogGame } from "@/lib/firestore-schema";
import { useStore } from "./store-context";
import { AccountMenu, ThemeMenu } from "./account-menu";
import { useWallet } from "./wallet-context";
import { useAccount } from "./account-context";
import { fetchRecentTopups } from "@/lib/api-client";
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="HASA GOLD STORE home">
      <img className="brand-logo" src="/favicon.svg" alt="" />
      <span>
        <strong>
          HASA<span className="text-primary"> GOLD</span>
        </strong>
        <small>GAMING TOP-UPS</small>
      </span>
    </Link>
  );
}

export function StoreHeader() {
  const [menu, setMenu] = useState(false);
  const [quick, setQuick] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { favorites } = useStore();
  const { balance, formatAmount, isLoaded, error: walletError } = useWallet();
  const { uid, ready } = useAccount();
  const { data, isLoading } = useGames();
  const freeFireGame = (data ?? []).find((game) => game.active && /free\s*fire/i.test(game.name));
  const { data: storeSettings } = useQuery({
    queryKey: ["storeSettings"],
    queryFn: fetchStoreSettings,
    staleTime: 0,
  });
  const navGames: readonly CatalogGame[] = isLoading ? [] : (data ?? []);
  const results = navGames.filter((game) =>
    `${game.name} ${game.currency}`.toLowerCase().includes(query.toLowerCase().trim()),
  );
  function search(event: FormEvent) {
    event.preventDefault();
    setQuick(false);
    navigate({ to: "/search", search: { q: query } });
  }
  return (
    <>
      {storeSettings?.maintenanceMode ? (
        <div className="preview-strip preview-strip--maintenance">
          <span className="preview-strip-icon" aria-hidden="true">
            🛠️
          </span>
          <span>Store maintenance is in progress; new orders are temporarily disabled.</span>
        </div>
      ) : storeSettings?.bannerEnabled && storeSettings.tagline ? (
        <div className="preview-strip preview-strip--announcement">
          <span className="preview-strip-icon" aria-hidden="true">
            ✨
          </span>
          <span className="preview-strip-copy">
            {freeFireGame && <strong>Today’s Free Fire deals</strong>}
            <span>{storeSettings.tagline}</span>
          </span>
          {freeFireGame && (
            <Link
              to="/games/$game"
              params={{ game: freeFireGame.id }}
              className="preview-strip-cta"
            >
              Free Fire deals <ArrowRight size={13} />
            </Link>
          )}
          <span className="preview-strip-fire" aria-hidden="true">
            🔥
          </span>
        </div>
      ) : (
        <div className="preview-strip preview-strip--announcement">
          <span className="preview-strip-icon" aria-hidden="true">
            🔥
          </span>
          <span>
            {freeFireGame
              ? "Today’s Free Fire deals are here — explore diamond top-ups!"
              : "Live store · Browse available games and place your order today."}
          </span>
          {freeFireGame && (
            <Link
              to="/games/$game"
              params={{ game: freeFireGame.id }}
              className="preview-strip-cta"
            >
              Explore <ArrowRight size={13} />
            </Link>
          )}
          <span className="preview-strip-fire" aria-hidden="true">
            💎
          </span>
        </div>
      )}
      <header className="store-header">
        <div className="container header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Main navigation">
            <Link to="/" activeProps={{ className: "active" }} activeOptions={{ exact: true }}>
              Home
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="games-trigger">
                  Games <ChevronDown size={13} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" sideOffset={12} className="games-menu">
                <div className="games-menu-head">
                  <span>Game collection</span>
                  <Link to="/games">
                    View all <ArrowUpRight size={14} />
                  </Link>
                </div>
                {navGames.map((game) => (
                  <DropdownMenuItem key={game.id} asChild className="game-menu-item">
                    <Link to="/games/$game" params={{ game: game.id }}>
                      <img src={game.image} alt="" width={44} height={44} />
                      <span>
                        <strong>{game.name}</strong>
                        <small>{game.currency} top-up</small>
                      </span>
                      <ArrowRight size={15} />
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Link
              to="/accounts"
              activeProps={{ className: "active" }}
              className="nav-accounts-link"
            >
              <BadgeCheck size={14} /> Accounts
            </Link>
            <Link to="/how-it-works" activeProps={{ className: "active" }}>
              How it works
            </Link>
            <Link to="/support" activeProps={{ className: "active" }}>
              Support
            </Link>
          </nav>
          <div className="header-tools">
            {ready && uid && (
              <Link
                to="/dashboard/wallet"
                className="wallet-header-pill"
                aria-label={
                  walletError
                    ? "Wallet balance unavailable"
                    : isLoaded
                      ? `Wallet balance: ${formatAmount(balance)}`
                      : "Wallet balance loading"
                }
                title="Open HASA Gold Wallet"
              >
                <span className="wallet-pill-icon">
                  <Wallet size={14} />
                </span>
                <span className="wallet-pill-val">
                  {walletError ? "—" : isLoaded ? formatAmount(balance) : "…"}
                </span>
              </Link>
            )}
            <Button variant="ghost" className="quick-search-button" onClick={() => setQuick(true)}>
              <Search />
              <span>Find your game</span>
            </Button>
            <ThemeMenu />
            <AccountMenu />
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu-button"
              aria-label={menu ? "Close navigation" : "Open navigation"}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {menu &&
          typeof document !== "undefined" &&
          createPortal(
            <div className="mobile-nav-backdrop" onClick={() => setMenu(false)}>
              <nav
                className="mobile-nav container"
                aria-label="Mobile navigation"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Wallet quick balance if logged in */}
                {ready && uid && (
                  <Link
                    to="/dashboard/wallet"
                    className="mobile-nav-wallet-card"
                    onClick={() => setMenu(false)}
                  >
                    <div className="mobile-nav-wallet-left">
                      <span className="mobile-nav-wallet-icon">
                        <Wallet size={16} />
                      </span>
                      <div>
                        <span className="mobile-nav-wallet-label">HASA Wallet</span>
                        <strong className="mobile-nav-wallet-amount">
                          {isLoaded ? formatAmount(balance) : "…"}
                        </strong>
                      </div>
                    </div>
                    <span className="mobile-nav-wallet-action">Top Up →</span>
                  </Link>
                )}

                <div className="mobile-nav-links-grid">
                  <Link to="/" className="mobile-nav-link" onClick={() => setMenu(false)}>
                    <Home size={16} className="text-primary" />
                    <span>Home</span>
                  </Link>
                  <Link to="/games" className="mobile-nav-link" onClick={() => setMenu(false)}>
                    <Gamepad2 size={16} className="text-amber-500" />
                    <span>Top-ups</span>
                  </Link>
                  <Link to="/accounts" className="mobile-nav-link" onClick={() => setMenu(false)}>
                    <BadgeCheck size={16} className="text-blue-500" />
                    <span>Game Accounts</span>
                  </Link>
                  <Link
                    to="/how-it-works"
                    className="mobile-nav-link"
                    onClick={() => setMenu(false)}
                  >
                    <HelpCircle size={16} className="text-emerald-500" />
                    <span>How it works</span>
                  </Link>
                  <Link to="/support" className="mobile-nav-link" onClick={() => setMenu(false)}>
                    <MessageCircle size={16} className="text-violet-500" />
                    <span>Support</span>
                  </Link>
                  <Link to="/status" className="mobile-nav-link" onClick={() => setMenu(false)}>
                    <Sparkles size={16} className="text-yellow-400" />
                    <span>System Status</span>
                  </Link>
                </div>

                {/* Quick Game shortcuts */}
                {navGames && navGames.length > 0 && (
                  <div className="mobile-nav-games-section">
                    <span className="mobile-nav-section-title">Popular Games</span>
                    <div className="mobile-nav-games-list">
                      {navGames.slice(0, 3).map((game) => (
                        <Link
                          key={game.id}
                          to="/games/$game"
                          params={{ game: game.id }}
                          className="mobile-nav-game-item"
                          onClick={() => setMenu(false)}
                        >
                          <img src={game.image} alt={game.name} width={28} height={28} />
                          <span>{game.name}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </nav>
            </div>,
            document.body,
          )}
      </header>
      <Dialog open={quick} onOpenChange={setQuick}>
        <DialogContent className="quick-search-dialog">
          <div className="quick-search-heading">
            <span className="quick-search-heading-icon">
              <Gamepad2 size={20} />
            </span>
            <div>
              <DialogTitle>Find your next top-up</DialogTitle>
              <DialogDescription>Search games or in-game currency.</DialogDescription>
            </div>
          </div>
          <form className="search-field quick-search-field" onSubmit={search}>
            <Search size={19} />
            <input
              aria-label="Quick search games"
              placeholder="Search games, diamonds, UC…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
            />
            <Button
              type="submit"
              size="icon"
              aria-label="View search results"
              className="quick-search-submit"
            >
              <ArrowRight size={18} />
            </Button>
          </form>
          <div className="quick-search-results-heading">
            <span>{query.trim() ? "MATCHING GAMES" : "AVAILABLE GAMES"}</span>
            <small>
              {results.length} {results.length === 1 ? "result" : "results"}
            </small>
          </div>
          <div className="quick-results">
            {results.slice(0, 6).map((game) => (
              <Link
                key={game.id}
                to="/games/$game"
                params={{ game: game.id }}
                onClick={() => {
                  setQuick(false);
                  setQuery("");
                }}
              >
                <span className="quick-result-art">
                  <img src={game.image} alt="" width={48} height={48} />
                </span>
                <span>
                  <strong>{game.name}</strong>
                  <small>
                    <Diamond size={12} /> {game.currency}
                  </small>
                </span>
                <span className="quick-result-arrow">
                  <ArrowUpRight size={16} />
                </span>
              </Link>
            ))}
            {results.length === 0 && (
              <div className="quick-search-empty">
                <Search size={20} />
                <strong>No matching games</strong>
                <span>Try a different game name or currency.</span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const ACTIVITY_PAGE_SIZE = 3;

export function LatestTopups() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["publicRecentTopups"],
    queryFn: fetchRecentTopups,
    staleTime: 0,
    refetchInterval: 60_000,
  });
  const orders = useMemo(() => data?.orders ?? [], [data]);

  const pages = Math.max(1, Math.ceil(orders.length / ACTIVITY_PAGE_SIZE));
  const [page, setPage] = useState(0);
  const [phase, setPhase] = useState<"in" | "out">("in");

  // Reset when the data set changes size so we never point past the last page.
  useEffect(() => {
    setPage((current) => (current < pages ? current : 0));
  }, [pages]);

  // Only animate when there is more than one page of activity.
  useEffect(() => {
    if (pages < 2) {
      setPhase("in");
      return;
    }
    let swapTimer: ReturnType<typeof setTimeout> | undefined;
    const cycle = setInterval(() => {
      setPhase("out");
      swapTimer = setTimeout(() => {
        setPage((current) => (current + 1) % pages);
        setPhase("in");
      }, 500);
    }, 5000);

    return () => {
      clearInterval(cycle);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, [pages]);

  const visible = orders.slice(
    page * ACTIVITY_PAGE_SIZE,
    page * ACTIVITY_PAGE_SIZE + ACTIVITY_PAGE_SIZE,
  );

  return (
    <section className="latest-topups" aria-labelledby="latest-topups-title">
      <div className="latest-topups-head">
        <div>
          <span className="latest-topups-eyebrow">
            <span /> REAL STORE ACTIVITY
          </span>
          <h2 id="latest-topups-title">Latest completed top-ups</h2>
          <p>Recent orders confirmed as completed. Customer details are kept private.</p>
        </div>
        <span className="latest-topups-live">
          <span /> Live feed
        </span>
      </div>
      {isLoading ? (
        <div className="latest-topups-empty">Loading recent completed orders…</div>
      ) : isError ? (
        <div className="latest-topups-empty">Recent order activity is temporarily unavailable.</div>
      ) : orders.length === 0 ? (
        <div className="latest-topups-empty">
          Completed top-ups will appear here when available.
        </div>
      ) : (
        <ol
          className={`activity-feed activity-phase-${phase}`}
          aria-live="polite"
          aria-atomic="true"
        >
          {visible.map((order, index) => (
            <li
              className="activity-item"
              key={`${page}-${order.updatedAt}-${index}`}
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <span className="activity-rail" aria-hidden="true">
                <span className="activity-dot">
                  <Check size={11} strokeWidth={3} />
                </span>
              </span>
              <article className="activity-card">
                <span className="activity-icon">
                  <Diamond size={17} />
                </span>
                <div className="activity-body">
                  <div className="activity-title-row">
                    <strong className="activity-game">{order.gameName}</strong>
                    <span className="activity-badge">
                      <Check size={10} strokeWidth={3} />{" "}
                      {order.status === "delivered" ? "Delivered" : "Completed"}
                    </span>
                  </div>
                  <span className="activity-package">{order.packageName}</span>
                </div>
                <span className="activity-time">
                  <Clock3 size={11} /> {timeAgo(order.updatedAt)}
                </span>
              </article>
            </li>
          ))}
        </ol>
      )}
      <p className="latest-topups-note">
        Only completed orders are shown. No Player IDs, names, or payment details are published.
      </p>
    </section>
  );
}

function timeAgo(timestamp: number): string {
  const elapsed = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function BottomNavigation() {
  const { pathname } = useLocation();
  const { favorites } = useStore();
  if (pathname.startsWith("/dashboard")) return null;
  const active = pathname.startsWith("/games")
    ? "games"
    : pathname.startsWith("/accounts")
      ? "accounts"
      : pathname.startsWith("/search")
        ? "search"
        : pathname.startsWith("/favorites")
          ? "favorites"
          : pathname.startsWith("/support") || pathname.startsWith("/how-it-works")
            ? "support"
            : pathname === "/"
              ? "home"
              : "none";
  return (
    <nav className="bottom-nav" aria-label="Bottom navigation" data-active={active}>
      <span className="bottom-nav-indicator" aria-hidden="true" />
      <Button asChild variant="ghost" className="bottom-nav-item">
        <Link to="/" aria-current={active === "home" ? "page" : undefined} viewTransition>
          <Home />
          <span>Home</span>
        </Link>
      </Button>
      <Button asChild variant="ghost" className="bottom-nav-item">
        <Link to="/games" aria-current={active === "games" ? "page" : undefined} viewTransition>
          <Gamepad2 />
          <span>Games</span>
        </Link>
      </Button>
      <Button asChild variant="ghost" className="bottom-nav-item">
        <Link
          to="/accounts"
          aria-current={active === "accounts" ? "page" : undefined}
          viewTransition
        >
          <ShoppingBag />
          <span>Accounts</span>
        </Link>
      </Button>
      <Button asChild variant="ghost" className="bottom-nav-item">
        <Link
          to="/favorites"
          aria-current={active === "favorites" ? "page" : undefined}
          viewTransition
        >
          <span className="bottom-nav-icon">
            <Heart />
            {favorites.length > 0 && <span className="bottom-nav-count">{favorites.length}</span>}
          </span>
          <span>Favorites</span>
        </Link>
      </Button>
      <Button asChild variant="ghost" className="bottom-nav-item">
        <Link to="/support" aria-current={active === "support" ? "page" : undefined} viewTransition>
          <HelpCircle />
          <span>Support</span>
        </Link>
      </Button>
    </nav>
  );
}

export function StoreFooter() {
  const { data: storeSettings } = useQuery({
    queryKey: ["storeSettings"],
    queryFn: fetchStoreSettings,
    staleTime: 0,
  });
  return (
    <footer className="store-footer">
      <div className="container footer-content">
        <div className="footer-main">
          <div className="footer-brand-section">
            <div className="footer-brand-row">
              <div className="footer-brand">
                <Brand />
              </div>
              <span className="footer-status-pill">
                <span className="footer-status-dot" aria-hidden="true" />
                Fast Delivery
              </span>
            </div>
            <p className="footer-tagline">
              {storeSettings?.tagline || "One place. Your favorite games."}
            </p>
            <div className="footer-trust">
              <span>
                <ShieldCheck size={12} /> Player ID only
              </span>
              <span>
                <BadgeCheck size={12} /> Manual review
              </span>
              <span>
                <Heart size={12} /> Saved favorites
              </span>
            </div>
            {(storeSettings?.supportEmail || storeSettings?.supportWhatsapp) && (
              <div className="footer-contact">
                {storeSettings?.supportEmail && (
                  <a href={`mailto:${storeSettings.supportEmail}`} className="footer-contact-link">
                    <span className="footer-contact-icon">
                      <Mail size={13} />
                    </span>
                    <span>{storeSettings.supportEmail}</span>
                    <ArrowUpRight size={12} className="footer-contact-arrow" />
                  </a>
                )}
                {storeSettings?.supportWhatsapp && (
                  <a
                    href={`https://wa.me/${storeSettings.supportWhatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-contact-link footer-contact-link--wa"
                  >
                    <span className="footer-contact-icon">
                      <MessageCircle size={13} />
                    </span>
                    <span>WhatsApp Support</span>
                    <ArrowUpRight size={12} className="footer-contact-arrow" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="footer-links-section">
            <div className="footer-link-group">
              <h4 className="footer-link-title">
                <Gamepad2 size={13} />
                Explore
              </h4>
              <ul className="footer-link-list">
                <li>
                  <Link to="/games">All Games</Link>
                </li>
                <li>
                  <Link to="/accounts">Game Accounts</Link>
                </li>
                <li>
                  <Link to="/favorites">Favorites</Link>
                </li>
                <li>
                  <Link to="/search" search={{ q: "" }}>
                    Search Games
                  </Link>
                </li>
              </ul>
            </div>
            <div className="footer-link-group">
              <h4 className="footer-link-title">
                <HelpCircle size={13} />
                Help &amp; Support
              </h4>
              <ul className="footer-link-list">
                <li>
                  <Link to="/how-it-works">How It Works</Link>
                </li>
                <li>
                  <Link to="/support">Support &amp; FAQ</Link>
                </li>
                <li>
                  <Link to="/status">Service Status</Link>
                </li>
              </ul>
            </div>
            <div className="footer-link-group">
              <h4 className="footer-link-title">
                <ShieldCheck size={13} />
                Legal
              </h4>
              <ul className="footer-link-list">
                <li>
                  <Link to="/privacy-policy">Privacy Policy</Link>
                </li>
                <li>
                  <Link to="/refund-policy">Refund Policy</Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-bottom-left">
            <div className="footer-bottom-meta">
              <span className="footer-copyright">
                &copy; {new Date().getFullYear()} HASA GOLD STORE
              </span>
              <a
                className="footer-developer"
                href="https://wa.me/94775352074"
                target="_blank"
                rel="noopener noreferrer"
                title="Chat with Pathum Software Solutions on WhatsApp (+94 77 535 2074)"
                aria-label="Chat with Pathum Software Solutions on WhatsApp"
              >
                <span className="footer-developer-mark" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    width="12"
                    height="12"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.39a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.44 9.9-9.9 0-2.64-1.03-5.13-2.9-7A9.83 9.83 0 0 0 12.04 2Zm0 18.02h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.11.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.37c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.26.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.15.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29Z" />
                  </svg>
                </span>
                <span className="footer-developer-text">
                  Developed by <strong>Pathum Software Solutions</strong>
                </span>
              </a>
            </div>
            <span className="footer-disclaimer">
              Eligible paid Free Fire orders are submitted to Nexaura; other games are fulfilled by
              our team. Provider acceptance is not delivery confirmation.
            </span>
          </div>
          <div className="footer-bottom-right">
            <span className="footer-payment-pill">
              <Wallet size={12} /> Wallet
            </span>
            <span className="footer-payment-pill">
              <Coins size={12} /> eZ Cash
            </span>
            <span className="footer-payment-pill">
              <Clock3 size={12} /> Instant &amp; Manual
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function FloatingWhatsAppButton() {
  const { data: storeSettings } = useQuery({
    queryKey: ["storeSettings"],
    queryFn: fetchStoreSettings,
    staleTime: 0,
  });
  const whatsapp = (storeSettings?.supportWhatsapp || "+94775352074").replace(/\D/g, "");

  return (
    <a
      className="floating-whatsapp-button"
      href={`https://wa.me/${whatsapp}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      title="Chat with us on WhatsApp"
    >
      <span className="floating-whatsapp-pulse" aria-hidden="true" />
      <MessageCircle size={25} strokeWidth={2.2} aria-hidden="true" />
      <span className="floating-whatsapp-label">Chat with us</span>
    </a>
  );
}

export function FavoriteButton({ game }: { game: CatalogGame }) {
  const { favorites, toggleFavorite } = useStore();
  const saved = favorites.includes(game.id);
  return (
    <Button
      variant="ghost"
      size="icon"
      className={`heart-button ${saved ? "is-saved" : ""}`}
      aria-label={`${saved ? "Remove" : "Add"} ${game.name} ${saved ? "from" : "to"} favorites`}
      aria-pressed={saved}
      title={saved ? "Remove favorite" : "Add favorite"}
      onClick={() => toggleFavorite(game.id)}
    >
      <Heart fill={saved ? "currentColor" : "none"} />
    </Button>
  );
}

export function GameCard({ game }: { game: CatalogGame }) {
  return (
    <article className="game-card">
      <div className={`game-art art-${game.tone}`}>
        <Link
          to="/games/$game"
          params={{ game: game.id }}
          aria-label={`Browse ${game.name} top-ups`}
        >
          <img
            src={game.image}
            alt={`${game.name} logo`}
            width={1024}
            height={768}
            loading="lazy"
          />
        </Link>
        <FavoriteButton game={game} />
        {game.active && (
          <div className="game-active-badge">
            <span className="game-active-badge-text">Active</span>
          </div>
        )}
        <div className="game-art-currency">
          {game.icon === "diamond" ? <Diamond size={11} /> : <Coins size={11} />}
          {game.currency}
        </div>
        <div className="art-game-name" aria-hidden="true">
          {game.id === "call-of-duty-mobile" ? (
            <>
              CALL OF DUTY<small>MOBILE</small>
            </>
          ) : (
            game.name.toUpperCase()
          )}
        </div>
      </div>
      <div className="game-card-body">
        <div className="game-name-row">
          <h3>
            <Link to="/games/$game" params={{ game: game.id }}>
              {game.name}
            </Link>
          </h3>
          <ArrowUpRight size={18} />
        </div>
        <p className="game-card-meta">
          <span className="game-card-currency">
            {game.icon === "diamond" ? <Diamond size={12} /> : <Coins size={12} />}
            {game.currency}
          </span>
          <span className="game-card-meta-dot" aria-hidden="true" />
          <span>Instant top-up</span>
        </p>
        <Button variant="outline" asChild className="w-full game-card-cta">
          <Link to="/games/$game" params={{ game: game.id }}>
            <span>View top-ups</span>
            <span className="game-card-cta-icon">
              <ArrowRight size={13} />
            </span>
          </Link>
        </Button>
      </div>
    </article>
  );
}

export function GameGrid({
  items = [],
  variant = "default",
}: {
  items?: readonly CatalogGame[];
  variant?: "default" | "rich";
}) {
  return (
    <div className={`game-grid${variant === "rich" ? " game-grid--rich" : ""}`}>
      {items.map((game) => (
        <GameCard key={game.id} game={game} />
      ))}
    </div>
  );
}

export function GameGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="game-grid" aria-label="Loading games" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="game-card">
          <div className="skeleton skeleton-block" style={{ aspectRatio: "4 / 3" }} />
          <div className="skeleton skeleton-line" style={{ marginTop: 12 }} />
          <div className="skeleton skeleton-line" style={{ width: "60%" }} />
        </div>
      ))}
    </div>
  );
}

/** Firestore-backed catalog grid with loading, empty, and error states. */
export function CatalogGrid({ items }: { items?: readonly CatalogGame[] }) {
  const { data, isLoading, error, refetch } = useGames();
  if (isLoading) return <GameGridSkeleton />;
  if (error)
    return (
      <div className="empty-state">
        <span className="empty-icon">
          <Search size={30} />
        </span>
        <h2>Couldn't load games</h2>
        <p>The catalog couldn't be loaded right now. Please check your connection and try again.</p>
        <Button onClick={() => void refetch()}>
          Try again <ArrowRight />
        </Button>
      </div>
    );
  const list = items ?? data ?? [];
  if (list.length === 0) return <EmptyState />;
  return <GameGrid items={list} variant="rich" />;
}

export function Steps({ full = false }: { full?: boolean }) {
  const items = [
    {
      icon: Gamepad2,
      title: "Pick your game",
      description: "Find the game you play and explore its top-up options.",
    },
    {
      icon: Diamond,
      title: "Choose your top-up",
      description: "Select a package from the current catalog.",
    },
    {
      icon: Check,
      title: "Submit payment proof",
      description:
        "For eZ Cash, upload your receipt for review. Eligible paid Free Fire top-ups are submitted to Nexaura; other games are fulfilled by our team.",
    },
  ];
  return (
    <div className={`steps-grid ${full ? "full-steps" : ""}`}>
      {items.map((item, index) => (
        <div className="step" key={item.title}>
          <div className="step-icon">
            <item.icon size={23} />
            <span>0{index + 1}</span>
          </div>
          <div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </div>
          {index < 2 && <ArrowRight className="step-arrow" size={18} />}
        </div>
      ))}
    </div>
  );
}

export function FAQ({ compact = false, query = "" }: { compact?: boolean; query?: string }) {
  const { data: firestoreFaqs } = useQuery({
    queryKey: ["storeFaqs"],
    queryFn: fetchStoreFaqs,
    staleTime: 0,
  });
  const currentFaqs = firestoreFaqs ?? faqs;
  const items = (compact ? currentFaqs.slice(0, 4) : currentFaqs).filter((item) =>
    `${item.question} ${item.answer}`.toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <div className="faq-list">
      {items.map((item) => (
        <details key={item.question}>
          <summary>
            {item.question}
            <ChevronDown size={18} />
          </summary>
          <p>{item.answer}</p>
        </details>
      ))}
      {items.length === 0 && (
        <p className="empty-state">No matching answers. Try a different search.</p>
      )}
    </div>
  );
}

export function SupportBand() {
  return (
    <section className="support-band">
      <div className="support-band-title">
        <span className="support-icon">
          <HelpCircle size={25} />
        </span>
        <div>
          <h2>A little help goes a long way.</h2>
          <p>Find answers before you top up.</p>
        </div>
      </div>
      <Button variant="outline" asChild>
        <Link to="/support">
          Visit support <ArrowUpRight />
        </Link>
      </Button>
    </section>
  );
}

export function PageIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="page-intro">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}

export function EmptyState({ favorite = false }: { favorite?: boolean }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{favorite ? <Heart size={30} /> : <Search size={30} />}</span>
      <h2>{favorite ? "Your favorites start here" : "No games found"}</h2>
      <p>
        {favorite
          ? "Save a game with the heart. Sign in to sync favorites to your account."
          : "Try a different game name, or search for Diamonds, Gold, UC, or CP."}
      </p>
      <Button asChild>
        <Link to="/games">
          Explore games <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}
