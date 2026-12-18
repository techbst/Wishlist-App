const WISHLIST_PAGE_QUERY = `#graphql
  query WishlistPageByHandle {
    pages(first: 1, query: "handle:wishlist") {
      nodes { id handle body }
    }
  }
`;

const WISHLIST_PAGE_CREATE = `#graphql
  mutation CreateWishlistPage($page: PageCreateInput!) {
    pageCreate(page: $page) {
      page { id handle }
      userErrors { field message }
    }
  }
`;

const WISHLIST_PAGE_UPDATE = `#graphql
  mutation UpdateWishlistPage($id: ID!, $page: PageUpdateInput!) {
    pageUpdate(id: $id, page: $page) {
      page { id handle }
      userErrors { field message }
    }
  }
`;

const wishlistPageContent = `
  <section class="wlapp-themed-page" data-wishlist-page>
    <a class="wlapp-page-fallback" href="/apps/wishlist?format=page">Open your wishlist</a>
    <header class="wlapp-themed-page__header">
      <div>
        <p class="wlapp-themed-page__eyebrow">SAVED FOR LATER</p>
        <h1>My wishlist</h1>
        <p data-wlapp-page-summary role="status">Loading your saved items…</p>
      </div>
      <div>
        <button type="button" data-wlapp-share>Share wishlist</button>
        <button type="button" data-wlapp-clear>Clear wishlist</button>
      </div>
    </header>
    <p role="status" data-wlapp-page-status></p>
    <div class="wlapp-themed-grid" data-wlapp-page-grid></div>
  </section>
`;

export async function ensureWishlistPage(admin) {
  const response = await admin.graphql(WISHLIST_PAGE_QUERY);
  const result = await response.json();
  if (result.errors?.length) {
    throw new Error(result.errors.map(({ message }) => message).join("; "));
  }

  const existing = result.data?.pages?.nodes?.[0];
  if (existing) {
    if (existing.body.includes("data-wishlist-page")) {
      return { created: false, updated: false, handle: existing.handle };
    }
    if (existing.body.trim()) {
      return { created: false, updated: false, handle: existing.handle };
    }

    const updateResponse = await admin.graphql(WISHLIST_PAGE_UPDATE, {
      variables: {
        id: existing.id,
        page: { body: wishlistPageContent },
      },
    });
    const updateResult = await updateResponse.json();
    const updatePayload = updateResult.data?.pageUpdate;
    assertMutationSucceeded(updateResult, updatePayload);
    return { created: false, updated: true, handle: updatePayload.page.handle };
  }

  const createResponse = await admin.graphql(WISHLIST_PAGE_CREATE, {
    variables: {
      page: {
        title: "Wishlist",
        handle: "wishlist",
        body: wishlistPageContent,
        isPublished: true,
      },
    },
  });
  const createResult = await createResponse.json();
  const createPayload = createResult.data?.pageCreate;
  assertMutationSucceeded(createResult, createPayload);
  return { created: true, updated: false, handle: createPayload.page.handle };
}

function assertMutationSucceeded(result, payload) {
  const errors = [
    ...(result.errors || []).map(({ message }) => message),
    ...(payload?.userErrors || []).map(({ message }) => message),
  ];
  if (errors.length || !payload?.page) {
    throw new Error(
      errors.join("; ") || "Shopify did not return the wishlist page.",
    );
  }
}
