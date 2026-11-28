import { redirect } from "react-router";

export const loader = async ({ request }) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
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
