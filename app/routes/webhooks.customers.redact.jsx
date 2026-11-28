import { authenticate } from "../shopify.server";
import { redactCustomerData } from "../services/privacy.server";

export const action = async ({ request }) => {
  const { shop, payload } = await authenticate.webhook(request);
  await redactCustomerData(shop, String(payload.customer?.id ?? ""));
  return new Response();
};
