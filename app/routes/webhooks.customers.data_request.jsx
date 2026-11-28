import { authenticate } from "../shopify.server";
import { recordCustomerDataRequest } from "../services/privacy.server";

export const action = async ({ request }) => {
  const { shop, payload } = await authenticate.webhook(request);
  await recordCustomerDataRequest(shop, payload);
  return new Response();
};
