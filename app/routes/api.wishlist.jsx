import { authenticate } from "../shopify.server";
import db from "../db.server";
import { addCustomerItem, canonicalItem, clearCustomerWishlist, createGuestWishlistShare, createWishlistShare, getCustomerWishlist, getLoggedInCustomerId, getProxyShop, recordAnalytics, removeCustomerItem } from "../services/wishlist.server";

const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const defaults = { enabled: true, buttonLabel: "Save to wishlist", accentColor: "#FF5C01", textColor: "#202223", iconColor: "#FF5C01", toastMessage: "Added to your wishlist", productButtonDisplay: "both", zIndex: 20, showOnProductPages: true, showOnCollectionPages: true, guestWishlists: true, customerWishlists: true, showOnProductCards: true, iconStyle: "heart", cardStyle: "floating", productButtonPosition: "product-info", showWishlistLink: false, wishlistSharing: true, pageHeading: "My wishlist", emptyMessage: "Your wishlist is empty.", keepInWishlistAfterCart: true, customization: "{}" };
const allowedEvents = new Set(["wishlist_add", "wishlist_remove", "wishlist_view", "wishlist_share", "wishlist_move_to_cart", "wishlist_cart_success", "wishlist_login", "wishlist_merge", "wishlist_product_unavailable"]);
const requestWindows = new Map();

export const loader = async ({ request }) => {
  const { session, liquid } = await authenticate.public.appProxy(request);
  const url = new URL(request.url);
  const shop = getProxyShop(request, session);
  const record = shop ? await db.wishlistSettings.findUnique({ where: { shop } }) : null;
  const settings = record ? { ...record, customization: safeCustomization(record.customization) } : defaults;
  if (url.searchParams.get("format") === "page") return wishlistPageResponse(settings, request, liquid);
  const customerId = getLoggedInCustomerId(request);
  const wishlist = shop && customerId && settings?.customerWishlists !== false ? await getCustomerWishlist(shop, customerId) : null;
  return new Response(JSON.stringify({ ...(settings || defaults), shop, customerId, items: wishlist?.items || [] }), { headers });
};

export const action = async ({ request }) => {
  const { session, admin } = await authenticate.public.appProxy(request);
  const shop = getProxyShop(request, session);
  if (!shop) return json({ error: "shop is required" }, 400);
  const settings = await db.wishlistSettings.findUnique({ where: { shop } });
  const rateKey = `${shop}:${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "proxy"}`;
  const now = Date.now();
  const window = requestWindows.get(rateKey);
  if (!window || now - window.startedAt > 60_000) requestWindows.set(rateKey, { startedAt: now, count: 1 });
  else if (++window.count > 180) return json({ error: "Too many requests" }, 429);
  let payload;
  try { payload = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return json({ error: "Invalid payload" }, 400);
  const customerId = getLoggedInCustomerId(request);
  const actionName = payload.action || (payload.eventType === "remove" ? "remove" : "add");
  if (actionName === "add" && customerId && settings?.customerWishlists === false) return json({ error: "Customer wishlists are disabled" }, 403);
  if (actionName === "add" && !customerId && settings?.guestWishlists === false) return json({ error: "Guest wishlists are disabled" }, 403);
  if (actionName === "share" && settings?.wishlistSharing === false) return json({ error: "Wishlist sharing is disabled" }, 403);
  if (actionName === "analytics" && !allowedEvents.has(payload.eventType)) return json({ error: "Unsupported event" }, 400);
  if (payload.eventType && !allowedEvents.has(payload.eventType)) return json({ error: "Unsupported event" }, 400);
  const item = canonicalItem(payload);
  if (["add", "remove"].includes(actionName) && !item) return json({ error: "productId is required" }, 400);
  if (actionName === "add" && customerId) {
    if (!(await catalogItemExists(admin, item))) return json({ error: "Product or variant is no longer available" }, 422);
    await addCustomerItem(shop, customerId, item);
  }
  if (actionName === "remove" && customerId) await removeCustomerItem(shop, customerId, item.variantKey);
  if (actionName === "clear" && customerId) await clearCustomerWishlist(shop, customerId);
  if (actionName === "share") {
    let share;
    if (customerId) {
      share = await createWishlistShare(shop, customerId, payload.expiresAt ? new Date(payload.expiresAt) : null);
    } else {
      if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 100) {
        return json({ error: "Save between 1 and 100 items before sharing." }, 400);
      }
      if (payload.items.some((shareItem) => !shareItem || typeof shareItem !== "object" || Array.isArray(shareItem))) {
        return json({ error: "Wishlist contains an invalid product." }, 400);
      }
      const items = payload.items.map((shareItem) => canonicalItem(shareItem));
      if (items.some((shareItem) => !shareItem)) return json({ error: "Wishlist contains an invalid product." }, 400);
      if (JSON.stringify(items).length > 256_000) return json({ error: "Wishlist is too large to share." }, 413);
      share = await createGuestWishlistShare(shop, items, payload.expiresAt ? new Date(payload.expiresAt) : null);
    }
    if (!share) return json({ error: "Save a product before sharing your wishlist." }, 400);
    await recordAnalytics(shop, { eventType: "wishlist_share", customerId, sessionId: payload.sessionKey });
    return json({ ok: true, shareToken: share?.token || null });
  }
  if (actionName === "analytics" || ["add", "remove"].includes(actionName)) await recordAnalytics(shop, { ...payload, customerId, sessionId: payload.sessionKey, eventType: payload.eventType || `wishlist_${actionName}` });
  if (["add", "remove"].includes(actionName)) await db.wishlistEvent.create({ data: { shop, eventType: actionName === "remove" ? "remove" : "save", productId: item.productId, productTitle: item.productTitle, productHandle: item.productHandle, sessionKey: String(payload.sessionKey || "").slice(0, 255), customerId } });
  return json({ ok: true });
};

function json(value, status = 200) { return new Response(JSON.stringify(value), { status, headers }); }

async function catalogItemExists(admin, item) {
  if (!admin) return false;
  try {
    const productResponse = await admin.graphql(`query ValidateProduct($id: ID!) { product(id: $id) { id } }`, { variables: { id: item.productId } });
    const product = (await productResponse.json()).data?.product;
    if (!product) return false;
    if (!item.variantId) return true;
    const variantResponse = await admin.graphql(`query ValidateVariant($id: ID!) { node(id: $id) { ... on ProductVariant { id product { id } } } }`, { variables: { id: item.variantId } });
    const variant = (await variantResponse.json()).data?.node;
    return Boolean(variant?.id && variant.product?.id === product.id);
  } catch {
    return false;
  }
}

function safeCustomization(value) { try { return JSON.parse(value || "{}"); } catch { return {}; } }

function wishlistPageResponse(_config, request, liquid) {
  const proxyPrefix = safeProxyPrefix(new URL(request.url).searchParams.get("path_prefix"));
  const html = `
    <link rel="stylesheet" href="${proxyPrefix}/assets/styles">
    <section class="wlapp-storefront-page wlapp-themed-page" data-wishlist-page>
      <div class="wlapp-page-shell">
        <header class="wlapp-themed-page__header">
          <div class="wlapp-page-intro">
            <p class="wlapp-themed-page__eyebrow">SAVED FOR LATER</p>
            <h1 class="wlapp-page-title" data-wlapp-page-heading>My wishlist</h1>
            <p class="wlapp-page-summary" data-wlapp-page-summary role="status">Loading your saved items…</p>
          </div>
          <nav class="wlapp-page-actions" aria-label="Wishlist actions">
            <button class="button button--secondary wlapp-page-action" type="button" data-wlapp-share aria-expanded="false" aria-controls="wlapp-share-panel">Share wishlist</button>
            <button class="button button--secondary wlapp-page-action" type="button" data-wlapp-clear>Clear wishlist</button>
            <a class="button button--primary wlapp-page-action" data-wlapp-continue href="/">Continue shopping</a>
          </nav>
        </header>
        <div class="wlapp-share-panel" id="wlapp-share-panel" data-wlapp-share-panel hidden>
          <p>Share this wishlist</p>
          <div class="wlapp-share-options" data-wlapp-share-options></div>
        </div>
        <p class="wlapp-page-status" role="status" data-wlapp-page-status></p>
        <div class="wlapp-themed-grid" data-wlapp-page-grid></div>
        <noscript><p>Please enable JavaScript to view your wishlist.</p></noscript>
      </div>
    </section>
    <script src="${proxyPrefix}/assets/script" defer></script>
  `;
  return liquid(html, { layout: true, headers: { "Cache-Control": "no-store" } });
}

function safeProxyPrefix(value) {
  const prefix = String(value || "");
  return /^\/(?:a|apps|community|tools)\/[a-z0-9_-]{1,30}$/i.test(prefix)
    ? prefix
    : "/apps/wishlist";
}

