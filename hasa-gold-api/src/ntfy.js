/**
 * Admin push notifications via ntfy (https://ntfy.sh or self-hosted).
 *
 * Server-only: reads NTFY_TOPIC (required to enable), NTFY_URL (defaults to
 * https://ntfy.sh), and optional NTFY_TOKEN (Bearer auth).
 * All notifications are fire-and-forget with a 5s timeout so an ntfy outage
 * never blocks or fails a customer order.
 */

function getNtfyConfig() {
  const topic = process.env.NTFY_TOPIC?.trim();
  if (!topic) return null;
  const baseUrl = (process.env.NTFY_URL?.trim() || "https://ntfy.sh").replace(/\/+$/, "");
  const token = process.env.NTFY_TOKEN?.trim() || "";
  const appBaseUrl = (process.env.APP_BASE_URL?.trim() || "https://hasagold.store").replace(
    /\/+$/,
    "",
  );
  return { topic, baseUrl, token, appBaseUrl };
}

function formatOrderItemsSummary(order) {
  if (Array.isArray(order.items) && order.items.length > 1) {
    return order.items
      .map((item) => `${item.packageName ?? "Package"} x${item.quantity ?? 1}`)
      .join(", ");
  }
  const qty = Math.max(1, Number(order.quantity ?? 1));
  return qty > 1 ? `${order.packageName} x${qty}` : String(order.packageName ?? "Top-up");
}

export async function sendNtfyNotification({ title, message, priority = "high", tags, clickUrl }) {
  const cfg = getNtfyConfig();
  if (!cfg) return;

  const headers = {
    "Content-Type": "text/plain; charset=utf-8",
    Title: String(title).slice(0, 200),
    Priority: priority,
  };
  if (tags) headers.Tags = tags;
  if (clickUrl) headers.Click = clickUrl;
  if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;

  try {
    const res = await fetch(`${cfg.baseUrl}/${encodeURIComponent(cfg.topic)}`, {
      method: "POST",
      headers,
      body: message,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.warn(`ntfy notification HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn("ntfy notification failed:", err instanceof Error ? err.message : String(err));
  }
}

export async function notifyAdminNewOrder(order) {
  const cfg = getNtfyConfig();
  if (!cfg || !order) return;

  const total = `LKR ${Number(order.pricePkr ?? 0).toLocaleString()}`;
  const packages = formatOrderItemsSummary(order);
  const title = `New Order: ${order.gameName} (${total})`;
  const message = [
    `Order: ${order.id}`,
    `Package: ${packages}`,
    `Player ID: ${order.playerId}${order.server ? ` (${order.server})` : ""}`,
    `Payment: ${order.paymentMethod || "unknown"} (${order.paymentStatus || "pending"})`,
    `Customer: ${order.customerEmail || order.customerUid}`,
  ].join("\n");

  await sendNtfyNotification({
    title,
    message,
    priority: "high",
    tags: "shopping_cart,moneybag",
    clickUrl: `${cfg.appBaseUrl}/admin/orders`,
  });
}

export async function notifyAdminPaymentProof(order) {
  const cfg = getNtfyConfig();
  if (!cfg || !order) return;

  const total = `LKR ${Number(order.pricePkr ?? 0).toLocaleString()}`;
  const packages = formatOrderItemsSummary(order);
  const title = `Proof Submitted: ${order.gameName} (${total})`;
  const message = [
    `Order: ${order.id}`,
    `Package: ${packages}`,
    `Player ID: ${order.playerId}`,
    `Method: ${order.paymentMethod || "manual"} — awaiting admin review`,
  ].join("\n");

  await sendNtfyNotification({
    title,
    message,
    priority: "high",
    tags: "receipt,bell",
    clickUrl: `${cfg.appBaseUrl}/admin/orders`,
  });
}
