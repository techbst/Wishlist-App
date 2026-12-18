ALTER TABLE "WishlistShare" ADD COLUMN "shopDomain" TEXT;
ALTER TABLE "WishlistShare" ADD COLUMN "itemsJson" TEXT;

UPDATE "WishlistShare"
SET "shopDomain" = "Shop"."shopDomain"
FROM "CustomerWishlist"
JOIN "Shop" ON "Shop"."id" = "CustomerWishlist"."shopId"
WHERE "CustomerWishlist"."id" = "WishlistShare"."wishlistId";

ALTER TABLE "WishlistShare" ALTER COLUMN "wishlistId" DROP NOT NULL;
ALTER TABLE "WishlistShare" ALTER COLUMN "shopDomain" SET NOT NULL;
CREATE INDEX "WishlistShare_shopDomain_createdAt_idx" ON "WishlistShare"("shopDomain", "createdAt");
