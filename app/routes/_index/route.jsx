import { redirect } from "react-router";

export const loader = async ({ request }) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  const apiKey = process.env.SHOPIFY_API_KEY;
  if (apiKey) {
    throw redirect(
      `https://admin.shopify.com/store/wishlist-by-bst/apps/${apiKey}`,
    );
  }

  return null;
};

export default function App() {
  return (
    <main>
      <h1>Wishlist</h1>
      <p>Open Wishlist from Apps in your Shopify admin.</p>
      <a href="https://admin.shopify.com/">Open Shopify Admin</a>
    </main>
  );
}
