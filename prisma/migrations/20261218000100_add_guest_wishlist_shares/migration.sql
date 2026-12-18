PRAGMA defer_foreign_keys=ON;

CREATE TABLE "new_WishlistShare" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "wishlistId" TEXT,
    "shopDomain" TEXT NOT NULL,
    "token" TEXT NOT NULL UNIQUE,
    "itemsJson" TEXT,
    "expiresAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WishlistShare_wishlistId_fkey" FOREIGN KEY ("wishlistId") REFERENCES "CustomerWishlist" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_WishlistShare" ("id", "wishlistId", "shopDomain", "token", "expiresAt", "createdAt")
SELECT "WishlistShare"."id", "WishlistShare"."wishlistId", "Shop"."shopDomain", "WishlistShare"."token", "WishlistShare"."expiresAt", "WishlistShare"."createdAt"
FROM "WishlistShare"
JOIN "CustomerWishlist" ON "CustomerWishlist"."id" = "WishlistShare"."wishlistId"
JOIN "Shop" ON "Shop"."id" = "CustomerWishlist"."shopId";

DROP TABLE "WishlistShare";
ALTER TABLE "new_WishlistShare" RENAME TO "WishlistShare";

CREATE INDEX "WishlistShare_wishlistId_createdAt_idx" ON "WishlistShare"("wishlistId", "createdAt");
CREATE INDEX "WishlistShare_shopDomain_createdAt_idx" ON "WishlistShare"("shopDomain", "createdAt");
