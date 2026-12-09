import test from "node:test";
import assert from "node:assert/strict";
import { ensureWishlistPage } from "../app/services/wishlist-page.server.js";

test("creates a published wishlist page with the storefront renderer", async () => {
  const calls = [];
  const admin = {
    async graphql(query, options) {
      calls.push({ query, options });
      if (query.includes("query WishlistPageByHandle")) {
        return Response.json({ data: { pages: { nodes: [] } } });
      }
      return Response.json({
        data: {
          pageCreate: {
            page: { id: "page-1", handle: "wishlist" },
            userErrors: [],
          },
        },
      });
    },
  };

  const result = await ensureWishlistPage(admin);

  assert.deepEqual(result, {
    created: true,
    updated: false,
    handle: "wishlist",
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.variables.page.isPublished, true);
  assert.match(calls[1].options.variables.page.body, /data-wishlist-page/);
  assert.match(calls[1].options.variables.page.body, /data-wlapp-page-grid/);
});

test("leaves an existing wishlist page with merchant content unchanged", async () => {
  let calls = 0;
  const admin = {
    async graphql() {
      calls++;
      return Response.json({
        data: {
          pages: {
            nodes: [
              {
                id: "page-1",
                handle: "wishlist",
                body: "<p>Store content</p>",
              },
            ],
          },
        },
      });
    },
  };

  const result = await ensureWishlistPage(admin);

  assert.deepEqual(result, {
    created: false,
    updated: false,
    handle: "wishlist",
  });
  assert.equal(calls, 1);
});

test("adds the wishlist renderer to an existing empty wishlist page", async () => {
  const calls = [];
  const admin = {
    async graphql(query, options) {
      calls.push({ query, options });
      if (query.includes("query WishlistPageByHandle")) {
        return Response.json({
          data: {
            pages: { nodes: [{ id: "page-1", handle: "wishlist", body: "" }] },
          },
        });
      }
      return Response.json({
        data: {
          pageUpdate: {
            page: { id: "page-1", handle: "wishlist" },
            userErrors: [],
          },
        },
      });
    },
  };

  const result = await ensureWishlistPage(admin);

  assert.deepEqual(result, {
    created: false,
    updated: true,
    handle: "wishlist",
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].options.variables.id, "page-1");
  assert.match(calls[1].options.variables.page.body, /data-wishlist-page/);
});
