import { authenticate } from "../shopify.server";
import { redactShopData } from "../services/privacy.server";

export const action = async ({ request }) => {
  const { shop } = await authenticate.webhook(request);
  await redactShopData(shop);
  return new Response();
};
