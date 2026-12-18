import db from "../db.server";

export async function recordCustomerDataRequest(shop, payload) {
  const requestId = String(payload.data_request?.id ?? "");
  if (!requestId) throw new Error("Missing Shopify customer data request ID.");

  await db.customerDataRequest.upsert({
    where: { shop_requestId: { shop, requestId } },
    create: { shop, requestId, customerId: String(payload.customer?.id ?? "") },
    update: {},
  });
}

export async function exportCustomerData(shop, requestId) {
  return db.$transaction(async (tx) => {
    const request = await tx.customerDataRequest.findUnique({
      where: { shop_requestId: { shop, requestId } },
    });
    if (!request) return null;

    const { customerId } = request;
    if (!customerId) return { request, wishlist: null, analytics: [], legacyEvents: [] };

    const [wishlist, analytics, legacyEvents] = await Promise.all([
      tx.customerWishlist.findFirst({
        where: { shop: { shopDomain: shop }, customerId },
        include: {
          items: true,
          shares: { select: { createdAt: true, expiresAt: true } },
        },
      }),
      tx.analyticsEvent.findMany({ where: { shop: { shopDomain: shop }, customerId } }),
      tx.wishlistEvent.findMany({ where: { shop, customerId } }),
    ]);
    return { request, wishlist, analytics, legacyEvents };
  });
}

export async function redactCustomerData(shop, customerId) {
  if (!customerId) return;

  await db.$transaction([
    db.customerWishlist.deleteMany({ where: { shop: { shopDomain: shop }, customerId } }),
    db.analyticsEvent.deleteMany({ where: { shop: { shopDomain: shop }, customerId } }),
    db.wishlistEvent.deleteMany({ where: { shop, customerId } }),
    db.customerDataRequest.deleteMany({ where: { shop, customerId } }),
  ]);
}

export async function redactShopData(shop) {
  await db.$transaction([
    db.wishlistShare.deleteMany({ where: { shopDomain: shop } }),
    db.shop.deleteMany({ where: { shopDomain: shop } }),
    db.session.deleteMany({ where: { shop } }),
    db.wishlistEvent.deleteMany({ where: { shop } }),
    db.wishlistSettings.deleteMany({ where: { shop } }),
    db.customerDataRequest.deleteMany({ where: { shop } }),
    db.webhookReceipt.deleteMany({ where: { shop } }),
  ]);
}
