/* eslint-disable no-undef, react/prop-types */
import { Link, useLoaderData, useSearchParams } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { Eye, Heart, ShoppingCart, UsersRound } from "lucide-react";

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const days = [7, 30, 90].includes(Number(url.searchParams.get("days")))
    ? Number(url.searchParams.get("days"))
    : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [productsResponse, shop] = await Promise.all([
    admin.graphql(
      `query DashboardProducts { products(first: 12, sortKey: TITLE) { nodes { id title handle featuredImage { url } priceRangeV2 { minVariantPrice { amount currencyCode } } } } }`,
    ),
    db.shop.findUnique({ where: { shopDomain: session.shop } }),
  ]);
  const products = (await productsResponse.json()).data?.products?.nodes || [];
  const productTitles = new Map(
    products.map((product) => [product.id, product.title]),
  );
  const events = shop
    ? await db.analyticsEvent.findMany({
        where: { shopId: shop.id, createdAt: { gte: since } },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const additions = events.filter(
    (event) => event.eventType === "wishlist_add",
  );
  const topCounts = new Map();
  additions.forEach((event) =>
    topCounts.set(event.productId, (topCounts.get(event.productId) || 0) + 1),
  );
  const recent = events.slice(0, 6).map((event) => ({
    id: event.id,
    action: event.eventType.replaceAll("_", " "),
    product:
      productTitles.get(event.productId) ||
      (event.productId ? "Product" : "Wishlist"),
    time: formatTime(event.createdAt),
  }));
  const dailyAdds = buildDailyAdditions(events, days);
  return {
    days,
    dailyAdds,
    recent,
    products: products
      .map((product) => ({ ...product, saves: topCounts.get(product.id) || 0 }))
      .filter((product) => product.saves > 0)
      .sort((a, b) => b.saves - a.saves)
      .slice(0, 5),
    metrics: {
      adds: additions.length,
      views: events.filter((event) => event.eventType === "wishlist_view")
        .length,
      activeWishlists: new Set(
        events
          .map((event) => event.sessionId || event.customerId)
          .filter(Boolean),
      ).size,
      movesToCart: events.filter(
        (event) => event.eventType === "wishlist_move_to_cart",
      ).length,
    },
  };
};

function buildDailyAdditions(events, days) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  today.setUTCDate(today.getUTCDate() - days + 1);
  const dailyAdds = Array.from({ length: days }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() + index);
    return {
      date: date.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(date),
      additions: 0,
    };
  });
  const dailyIndex = new Map(dailyAdds.map((day, index) => [day.date, index]));
  events.forEach((event) => {
    if (event.eventType !== "wishlist_add") return;
    const index = dailyIndex.get(new Date(event.createdAt).toISOString().slice(0, 10));
    if (index !== undefined) dailyAdds[index].additions += 1;
  });
  return dailyAdds;
}

function formatTime(date) {
  const minutes = Math.max(
    1,
    Math.round((Date.now() - new Date(date).getTime()) / 60000),
  );
  return minutes < 60
    ? `${minutes} min ago`
    : `${Math.round(minutes / 60)} hr ago`;
}

export default function Index() {
  const { days, dailyAdds, metrics, recent, products } = useLoaderData();
  const [searchParams] = useSearchParams();
  return (
    <s-page
      heading="Wishlist overview"
      inlineSize="large"
    >
      <s-button slot="primary-action" variant="primary" href="/app/additional">
        Customize wishlist
      </s-button>
      <div className="dashboard-shell overview-layout">
        <div className="overview-toolbar">
          <nav className="trend-periods" aria-label="Wishlist overview date range">
            {[7, 30, 90].map((period) => {
              const params = new URLSearchParams(searchParams);
              params.set("days", period);
              return (
                <Link
                  to={{ search: params.toString() }}
                  preventScrollReset
                  aria-current={days === period ? "true" : undefined}
                  key={period}
                >
                  {period} days
                </Link>
              );
            })}
          </nav>
        </div>
        <section
          className="dashboard-metrics"
          aria-label="Wishlist metrics"
        >
          <Metric
            label="Wishlist saves"
            value={metrics.adds}
            icon={<Heart size={18} aria-hidden="true" />}
          />
          <Metric
            label="Wishlist views"
            value={metrics.views}
            icon={<Eye size={18} aria-hidden="true" />}
          />
          <Metric
            label="Moved to cart"
            value={metrics.movesToCart}
            icon={<ShoppingCart size={18} aria-hidden="true" />}
          />
          <Metric
            label="Active wishlists"
            value={metrics.activeWishlists}
            icon={<UsersRound size={18} aria-hidden="true" />}
          />
        </section>
        <div className="dashboard-main-grid">
          <s-box
            class="dashboard-panel"
            padding="base"
            background="base"
            borderWidth="base"
            borderColor="base"
            borderRadius="base"
          >
            <div className="trend-header">
              <div>
                <h2>Wishlist activity</h2>
              </div>
            </div>
            <TrendChart data={dailyAdds} />
          </s-box>
          <s-box
            class="dashboard-panel setup-panel"
            padding="base"
            background="base"
            borderWidth="base"
            borderColor="base"
            borderRadius="base"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2>Complete your storefront setup</h2>
              </div>
            </div>
            <ol className="setup-steps">
              <li>
                <span>1</span>
                <div>
                  <strong>Enable the app embed</strong>
                  <p>Turn Wishlist on in your theme editor.</p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Add wishlist blocks</strong>
                  <p>Place buttons and links where shoppers need them.</p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Match your brand</strong>
                  <p>Choose your colors, style, and product placement.</p>
                </div>
              </li>
            </ol>
            <s-button variant="primary" href="/app/help">
              View setup guide
            </s-button>
          </s-box>
        </div>
        <div className="dashboard-bottom-grid">
          <s-box
            class="dashboard-panel"
            padding="base"
            background="base"
            borderWidth="base"
            borderColor="base"
            borderRadius="base"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2>Top wishlisted products</h2>
              </div>
              <s-button variant="tertiary" href="/app/wishlist">
                View wishlist
              </s-button>
            </div>
            {products.length ? (
              products.map((product) => (
                <div
                  className="product-row"
                  key={product.id}
                >
                  {product.featuredImage?.url ? (
                    <img
                      className="product-thumbnail"
                      src={product.featuredImage.url}
                      alt=""
                      loading="lazy"
                    />
                  ) : (
                    <div className="product-thumbnail product-thumbnail-empty">
                      <s-icon type="product" />
                    </div>
                  )}
                  <div className="product-info">
                    <strong>{product.title}</strong>
                  </div>
                  <span className="product-save-count">
                    {product.saves.toLocaleString()} {product.saves === 1 ? "save" : "saves"}
                  </span>
                </div>
              ))
            ) : (
              <p className="dashboard-empty-state">
                Product rankings will appear here after shoppers save items
                from your storefront.
              </p>
            )}
          </s-box>
          <s-box
            class="dashboard-panel"
            padding="base"
            background="base"
            borderWidth="base"
            borderColor="base"
            borderRadius="base"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2>Recent activity</h2>
              </div>
            </div>
            {recent.length ? (
              recent.map((item) => (
                <div className="dashboard-activity-row" key={item.id}>
                  <span className="activity-indicator" aria-hidden="true" />
                  <div className="activity-copy">
                    <strong>{item.action}</strong>
                    <span>{item.product}</span>
                  </div>
                  <time className="activity-time">{item.time}</time>
                </div>
              ))
            ) : (
              <p className="dashboard-empty-state">
                Shopper activity will show here as people use Wishlist in your
                store.
              </p>
            )}
          </s-box>
        </div>
      </div>
    </s-page>
  );
}

function Metric({ label, value, icon }) {
  return (
    <s-box
      class="dashboard-metric"
      padding="base"
      background="base"
      borderWidth="base"
      borderColor="base"
      borderRadius="base"
    >
      <div className="dashboard-metric-content">
        <div className="metric-heading">
          <span>{label}</span>
          <span className="metric-icon">{icon}</span>
        </div>
        <strong className="metric-value">
          {typeof value === "number" ? value.toLocaleString() : value}
        </strong>
      </div>
    </s-box>
  );
}

function TrendChart({ data }) {
  const width = 720;
  const height = 180;
  const paddingX = 12;
  const paddingY = 16;
  const maxValue = Math.max(...data.map((point) => point.additions), 1);
  const plotHeight = height - paddingY * 2;
  const plotWidth = width - paddingX * 2;
  const points = data.map((point, index) => {
    const x = paddingX + (index / Math.max(data.length - 1, 1)) * plotWidth;
    const y = height - paddingY - (point.additions / maxValue) * plotHeight;
    return { x, y };
  });
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  const area = `${paddingX},${height - paddingY} ${line} ${width - paddingX},${height - paddingY}`;
  const total = data.reduce((sum, point) => sum + point.additions, 0);

  return (
    <div className="trend-chart">
      <svg
        className="trend-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Wishlist saves per day, ${total} total over the selected period`}
      >
        <defs>
          <linearGradient id="wishlist-trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ff5c01" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ff5c01" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((position) => (
          <line
            key={position}
            className="trend-grid-line"
            x1={paddingX}
            x2={width - paddingX}
            y1={paddingY + plotHeight * position}
            y2={paddingY + plotHeight * position}
          />
        ))}
        <polygon
          points={area}
          fill="url(#wishlist-trend-fill)"
        />
        <polyline
          className="trend-line"
          points={line}
          fill="none"
        />
        {points.length > 0 && (
          <circle
            className="trend-current-point"
            cx={points[points.length - 1].x}
            cy={points[points.length - 1].y}
            r="4"
          />
        )}
      </svg>
      <div className="trend-axis">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor((data.length - 1) / 2)]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
