/* eslint-disable react/prop-types */
import { useLoaderData } from "react-router";
import { useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = await db.shop.findUnique({ where: { shopDomain: session.shop } });
  const customers = shop ? await db.customerWishlist.count({ where: { shopId: shop.id } }) : 0;
  const requests = await db.customerDataRequest.findMany({
    where: { shop: session.shop },
    select: { requestId: true, receivedAt: true },
    orderBy: { receivedAt: "desc" },
  });
  return Response.json({ customers, requests }, {
    headers: { "Cache-Control": "private, no-store" },
  });
};

export default function CustomersPage() {
  const { customers, requests } = useLoaderData();
  const [downloading, setDownloading] = useState(null);
  const [error, setError] = useState("");

  async function downloadRequest(requestId) {
    setDownloading(requestId);
    setError("");
    try {
      const response = await fetch("/app/customers/export", {
        method: "POST",
        body: new URLSearchParams({ requestId }),
      });
      if (!response.ok) throw new Error("Download failed");
      const report = await response.json();
      const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {
        type: "application/json",
      }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `wishlist-data-request-${requestId}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("The customer data export could not be downloaded. Try again.");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <s-page
      heading="Customers"
      inlineSize="large"
    >
      <div className="dashboard-shell">
        <section className="metrics" aria-label="Customer wishlist metrics">
          <s-box
            class="metric"
            padding="base"
            background="base"
            borderWidth="base"
            borderColor="base"
            borderRadius="base"
          >
            <div className="metric-content">
              <span className="metric-label">Active customer wishlists</span>
              <strong>{customers.toLocaleString()}</strong>
            </div>
          </s-box>
        </section>
        <s-section heading="Customer data requests">
          <p>Download the response for a Shopify privacy request. Store owners can use the download to fulfill the request from the customer.</p>
          {error && <p role="alert">{error}</p>}
          {requests.length ? (
            <ul className="mt-4 divide-y divide-wishlist-line">
              {requests.map(({ requestId, receivedAt }) => (
                <li key={requestId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>Request {requestId} · {receivedAt.slice(0, 10)}</span>
                  <s-button
                    type="button"
                    disabled={downloading !== null}
                    onClick={() => downloadRequest(requestId)}
                  >
                    {downloading === requestId ? "Downloading…" : "Download response"}
                  </s-button>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No customer data requests have been received.</p>}
        </s-section>
      </div>
    </s-page>
  );
}
export const headers = (headersArgs) => boundary.headers(headersArgs);
