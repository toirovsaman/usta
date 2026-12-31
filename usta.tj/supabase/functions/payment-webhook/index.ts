import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createPaymentAdapter, type Provider } from "../_shared/paymentService.ts";

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method Not Allowed", { status:405 });
  const body = await request.text();
  const url = new URL(request.url);
  const provider = String(url.searchParams.get("provider") ?? "").toLowerCase() as Provider;
  if (!["dc","eskhata","alif","visa"].includes(provider)) {
    return new Response("Unknown provider", { status:404 });
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const adapter = createPaymentAdapter(provider);
  let verified;
  try {
    verified = await adapter.verifyWebhook(request.headers, body);
  } catch (error) {
    return new Response(JSON.stringify({ error:error instanceof Error ? error.message : "Webhook verification failed" }), { status:503 });
  }
  if (!verified.valid) return new Response("Invalid signature", { status:401 });

  let payload: Record<string, unknown> = {};
  try { payload = JSON.parse(body); } catch { return new Response("Invalid JSON", { status:400 }); }
  const orderId = String(payload.order_id ?? payload.metadata?.order_id ?? "");
  const providerOrderId = String(payload.provider_order_id ?? payload.order_id ?? "");
  const eventId = verified.eventId ?? String(payload.event_id ?? payload.transaction_id ?? payload.provider_transaction_id ?? "");
  if (!eventId) return new Response("Missing event id", { status:400 });
  if (!orderId) return new Response("Missing order id", { status:400 });

  const existing = await supabase
    .from("payment_webhook_events")
    .select("id,processed")
    .eq("provider", provider)
    .eq("event_id", eventId)
    .maybeSingle();
  if (existing.data?.processed) return new Response("ok", { status:200 });

  const eventInsert = await supabase.from("payment_webhook_events").insert({
    provider,
    event_id:eventId,
    order_id:orderId,
    signature_valid:true,
    processed:false,
    payload,
  });
  if (eventInsert.error && existing.data === null) return new Response("Webhook record failed", { status:500 });

  const orderLookup = await supabase.from("payment_orders").select("*").eq("id",orderId).maybeSingle();
  if (!orderLookup.data) return new Response("Unknown order", { status:404 });
  if (orderLookup.data.provider !== provider) return new Response("Payment provider mismatch", { status:400 });
  if (providerOrderId && orderLookup.data.provider_order_id && providerOrderId !== orderLookup.data.provider_order_id) {
    return new Response("Provider order mismatch", { status:400 });
  }

  const statusCheck = providerOrderId
    ? await adapter.getStatus(providerOrderId)
    : { status:"pending", raw:payload };
  if (!["paid","failed","cancelled","refunded"].includes(statusCheck.status)) {
    await supabase.from("payment_webhook_events").update({ processed:true, processed_at:new Date().toISOString() }).eq("provider",provider).eq("event_id",eventId);
    return new Response("ok", { status:200 });
  }

  const rawStatus = statusCheck.raw as Record<string, unknown>;
  const providerAmountMinor = rawStatus.amount_minor
    ?? rawStatus.amountMinor
    ?? rawStatus.amount;
  if (providerAmountMinor !== undefined) {
    const numericAmount = Number(providerAmountMinor);
    const normalizedAmount = numericAmount < 1000
      ? Math.round(numericAmount * 100)
      : Math.round(numericAmount);
    if (!Number.isFinite(normalizedAmount) || normalizedAmount !== orderLookup.data.amount_minor) {
      return new Response("Payment amount mismatch", { status:400 });
    }
  }

  const providerCurrency = String(rawStatus.currency ?? rawStatus.currency_code ?? "").toUpperCase();
  if (providerCurrency && providerCurrency !== String(orderLookup.data.currency).toUpperCase()) {
    return new Response("Payment currency mismatch", { status:400 });
  }

  const providerCurrency = String(rawStatus.currency ?? rawStatus.currency_code ?? "").toUpperCase();
  if (providerCurrency && providerCurrency !== String(orderLookup.data.currency).toUpperCase()) {
    return new Response("Payment currency mismatch", { status:400 });
  }

  await supabase.from("payment_transactions").upsert({
    order_id:orderId,
    provider,
    provider_transaction_id:providerOrderId,
    status:statusCheck.status,
    amount_minor:orderLookup.data.amount_minor,
    currency:orderLookup.data.currency,
    raw_payload:{ webhook:payload, provider_status:statusCheck.raw },
  }, { onConflict:"order_id,provider_transaction_id,status" });

  if (statusCheck.status==="paid") {
    const confirmation = await supabase.rpc("confirm_paid_order", { p_order_id:orderId });
    if (confirmation.error) {
      await supabase.from("payment_webhook_events").update({
        error:confirmation.error.message,
        processed:false,
      }).eq("provider",provider).eq("event_id",eventId);
      return new Response("Activation failed", { status:500 });
    }
  } else {
    await supabase.from("payment_orders").update({
      status:statusCheck.status,
      paid_at:null,
      updated_at:new Date().toISOString(),
    }).eq("id",orderId);
    if (statusCheck.status==="refunded") {
      await supabase.rpc("confirm_paid_order", { p_order_id:orderId });
    }
  }
  await supabase.from("payment_webhook_events").update({
    processed:true,
    processed_at:new Date().toISOString(),
  }).eq("provider",provider).eq("event_id",eventId);
  return new Response("ok", { status:200 });
});
