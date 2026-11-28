/* eslint-disable react/prop-types */
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = await db.shop.findUnique({
    where: { shopDomain: session.shop },
  });
  const wishlists = shop
    ? await db.customerWishlist.findMany({
        where: { shopId: shop.id },
        include: { items: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
      })
    : [];
  const products = new Map();
  wishlists
    .flatMap((wishlist) => wishlist.items)
    .forEach((item) => {
      const key = item.productId;
      const current = products.get(key) || {
        id: key,
        title: item.productTitle || key,
        adds: 0,
      };
      current.adds += 1;
      products.set(key, current);
    });
  return {
    customers: wishlists.length,
    items: wishlists.reduce(
      (total, wishlist) => total + wishlist.items.length,
      0,
    ),
    products: [...products.values()]
      .sort((a, b) => b.adds - a.adds)
      .slice(0, 20),
  };
};

export default function WishlistPage() {
  const { customers, items, products } = useLoaderData();
  return (
    <s-page
      heading="Wishlist"
      subheading="Saved products across signed-in customer wishlists."
      inlineSize="large"
    >
      <div className="font-sans text-wishlist-ink">
        <section className="mb-5 grid grid-cols-4 gap-[18px] max-md:grid-cols-2">
          <Metric label="Customer wishlists" value={customers} />
          <Metric label="Saved items" value={items} />
        </section>
        <s-box
          class="top-products-card block"
          padding="base"
          background="base"
          borderWidth="base"
          borderColor="base"
          borderRadius="base"
        >
          <div className="card-heading">
            <div>
              <h2>Most saved products</h2>
              <p className="muted">Aggregate counts only.</p>
            </div>
          </div>
          {products.length ? (
            products.map((product) => (
              <div className="product-row" key={product.id}>
                <div className="product-info">
                  <strong>{product.title}</strong>
                  <span>{product.adds} saved variants</span>
                </div>
              </div>
            ))
          ) : (
            <p className="empty-state">No signed-in customer wishlists yet.</p>
          )}
        </s-box>
      </div>
    </s-page>
  );
}

function Metric({ label, value }) {
  return (
    <s-box
      class="metric"
      padding="base"
      background="base"
      borderWidth="base"
      borderColor="base"
      borderRadius="base"
    >
      <div className="metric-content">
        <span className="metric-label">{label}</span>
        <strong>{Number(value).toLocaleString()}</strong>
      </div>
    </s-box>
  );
}
export const headers = (headersArgs) => boundary.headers(headersArgs);
