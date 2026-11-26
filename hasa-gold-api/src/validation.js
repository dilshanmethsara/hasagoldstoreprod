import { createHash } from "node:crypto";
import { z } from "zod";
import { ApiError } from "./errors.js";

const OrderItemInput = z.strictObject({
  productId: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9_-]+$/),
  quantity: z.number().int().min(1).max(20),
});

export const CreateOrderBody = z
  .strictObject({
    productId: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[a-zA-Z0-9_-]+$/)
      .optional(),
    playerId: z.string().trim().min(1).max(128),
    server: z.string().trim().max(100),
    paymentMethod: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .regex(/^[a-z0-9][a-z0-9_-]*$/),
    quantity: z.number().int().min(1).max(20).optional().default(1),
    items: z.array(OrderItemInput).min(1).max(20).optional(),
  })
  .refine((data) => Boolean(data.productId) || (Array.isArray(data.items) && data.items.length > 0), {
    message: "Select at least one package.",
  });

export const PaymentDecisionBody = z.strictObject({
  decision: z.enum(["confirm", "reject"]),
});

export function parseBody(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(400, "The request contains invalid or missing fields.", "invalid_input");
  }
  return parsed.data;
}

export function createIdempotencyDocumentId(uid, key) {
  return createHash("sha256").update(`${uid}:${key}`).digest("hex");
}

export function createRequestFingerprint(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function validateCatalogProduct(productId, product, game, playerId, server, quantity = 1) {
  if (
    !product ||
    product.active !== true ||
    typeof product.gameSlug !== "string" ||
    typeof product.amount !== "number" ||
    !Number.isFinite(product.amount) ||
    typeof product.unitLabel !== "string" ||
    typeof product.priceUsd !== "number" ||
    !Number.isFinite(product.priceUsd) ||
    typeof product.pricePkr !== "number" ||
    !Number.isFinite(product.pricePkr) ||
    product.priceUsd < 0 ||
    product.pricePkr < 0 ||
    !game ||
    game.active !== true ||
    game.slug !== product.gameSlug ||
    typeof game.name !== "string" ||
    !game.name.trim()
  ) {
    throw new ApiError(409, "This product is no longer available.", "product_unavailable");
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new ApiError(400, "Quantity must be between 1 and 20.", "invalid_quantity");
  }
  if (
    Array.isArray(game.serverOptions) &&
    game.serverOptions.length > 0 &&
    !game.serverOptions.includes(server)
  ) {
    throw new ApiError(400, "Choose a valid server for this game.", "invalid_server");
  }
  if (product.gameSlug === "free-fire" && !/^\d{6,15}$/.test(playerId)) {
    throw new ApiError(
      400,
      "Enter a Free Fire Player ID containing 6 to 15 digits.",
      "invalid_player_id",
    );
  }
  return {
    productId,
    gameSlug: product.gameSlug,
    gameName: game.name.trim(),
    packageName:
      typeof product.name === "string" && product.name.trim()
        ? product.name.trim()
        : `${product.amount.toLocaleString()} ${product.unitLabel}`,
    quantity,
    amount: Number((product.amount * quantity).toFixed(2)),
    unitLabel: product.unitLabel,
    priceUsd: Number((product.priceUsd * quantity).toFixed(2)),
    pricePkr: Number((product.pricePkr * quantity).toFixed(2)),
    ...(product.gameSlug === "free-fire" ? { nexauraProductId: product.nexauraProductId } : {}),
  };
}

export function validateCatalogOrderItems(requestedItems, productsById, gamesBySlug, playerId, server) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    throw new ApiError(400, "Select at least one package.", "invalid_input");
  }

  // Merge duplicate productIds in case client sends repeats
  const merged = new Map();
  for (const entry of requestedItems) {
    const qty = Number(entry.quantity) || 1;
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw new ApiError(400, "Quantity must be between 1 and 20.", "invalid_quantity");
    }
    const nextQty = (merged.get(entry.productId) ?? 0) + qty;
    if (nextQty > 20) {
      throw new ApiError(400, "Maximum quantity per package is 20.", "invalid_quantity");
    }
    merged.set(entry.productId, nextQty);
  }

  let targetGameSlug = null;
  let targetGame = null;
  const validatedItems = [];

  for (const [productId, quantity] of merged.entries()) {
    const product = productsById.get(productId);
    const game = product?.gameSlug ? gamesBySlug.get(product.gameSlug) : null;
    const item = validateCatalogProduct(productId, product, game, playerId, server, quantity);
    if (!targetGameSlug) {
      targetGameSlug = item.gameSlug;
      targetGame = game;
    } else if (item.gameSlug !== targetGameSlug) {
      throw new ApiError(400, "All cart items must belong to the same game.", "mixed_game_cart");
    }
    validatedItems.push({
      productId: item.productId,
      ...(item.nexauraProductId ? { nexauraProductId: item.nexauraProductId } : {}),
      packageName: item.packageName,
      quantity: item.quantity,
      unitAmount: product.amount,
      amount: item.amount,
      unitLabel: item.unitLabel,
      unitPriceUsd: product.priceUsd,
      unitPricePkr: product.pricePkr,
      priceUsd: item.priceUsd,
      pricePkr: item.pricePkr,
    });
  }

  const totalAmount = Number(validatedItems.reduce((sum, i) => sum + i.amount, 0).toFixed(2));
  const totalPriceUsd = Number(validatedItems.reduce((sum, i) => sum + i.priceUsd, 0).toFixed(2));
  const totalPricePkr = Number(validatedItems.reduce((sum, i) => sum + i.pricePkr, 0).toFixed(2));
  const totalQuantity = validatedItems.reduce((sum, i) => sum + i.quantity, 0);
  const first = validatedItems[0];
  const summaryPackageName =
    validatedItems.length === 1
      ? first.packageName
      : `${first.packageName} + ${validatedItems.length - 1} more`;

  return {
    productId: first.productId,
    gameSlug: targetGameSlug,
    gameName: targetGame.name.trim(),
    packageName: summaryPackageName,
    quantity: totalQuantity,
    amount: totalAmount,
    unitLabel: first.unitLabel,
    priceUsd: totalPriceUsd,
    pricePkr: totalPricePkr,
    items: validatedItems,
  };
}
