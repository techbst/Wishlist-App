import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  return null;
};

export default function HelpPage() {
  return (
    <s-page
      heading="Help"
      subheading="Set up Wishlist on your theme. No theme.liquid code changes are required."
      inlineSize="large"
    >
      <div className="font-sans text-wishlist-ink">
        <div className="grid grid-cols-2 gap-6 max-md:grid-cols-1">
          <s-box
            class="performance-card"
            padding="base"
            background="base"
            borderWidth="base"
            borderColor="base"
            borderRadius="base"
          >
            <h2>1. Optional: enable the app embed</h2>
            <p className="muted">
              Open Online Store → Themes → Customize → App embeds. Enable
              Wishlist and click Save to enable automatic product-card buttons
              and header links. The wishlist page itself works without adding
              a page widget or theme block.
            </p>
            <h2 className="help-heading">2. Add storefront blocks</h2>
            <p className="muted">
              Use the Wishlist button block on product templates, Wishlist page
              link or count in the header, and Floating wishlist link only if
              you want an additional entry point. The app creates a published
              Wishlist page during installation. Storefront links open the
              automatic page at <code>/apps/wishlist?format=page</code>, which
              loads its own script and styles and displays saved products. No
              page widget is required.
            </p>
            <h2 className="help-heading">3. Configure the app</h2>
            <p className="muted">
              Open Settings, choose the icon and card style, then click Save
              settings. Changes are read by the storefront app proxy on the next
              page load.
            </p>
          </s-box>
          <s-box
            class="quick-card"
            padding="base"
            background="base"
            borderWidth="base"
            borderColor="base"
            borderRadius="base"
          >
            <h2>When a button is missing</h2>
            <p className="muted">
              Confirm the embed is enabled, the app proxy is configured as
              /apps/wishlist, and the theme has not blocked app embeds. Product
              cards are discovered after AJAX filtering and infinite-scroll
              updates.
            </p>
            <h2 className="help-heading">When data is missing</h2>
            <p className="muted">
              Guest items remain in browser storage. Signed-in items require the
              Shopify app proxy and the customer ID supplied by Shopify.
              Reinstalling or changing browsers does not remove server-side
              customer items.
            </p>
            <s-button variant="tertiary" href="/app/additional">
              Open settings
            </s-button>
          </s-box>
        </div>
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
