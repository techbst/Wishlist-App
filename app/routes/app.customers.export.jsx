import { authenticate } from "../shopify.server";
import { exportCustomerData } from "../services/privacy.server";

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const requestId = (await request.formData()).get("requestId");
  if (typeof requestId !== "string" || !requestId) {
    return new Response("Missing request ID", { status: 400 });
  }
  const report = await exportCustomerData(session.shop, requestId);
  if (!report) return new Response("Request not found", { status: 404 });

  return Response.json(report, {
    headers: { "Cache-Control": "private, no-store" },
  });
};
