import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createPaymentAdapter, safeCheckoutUrl, type Provider } from "../_shared/paymentService.ts";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = request.headers.get("authorization");
    if (!auth) return new Response(JSON.stringify({ error:"Требуется авторизация" }), { status:401, headers:{...cors,"content-type":"application/json"} });
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, anonKey, { global:{ headers:{ authorization:auth } } });
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceRoleKey) {
      return new Response(JSON.stringify({ error:"Server payment configuration is missing" }), { status:503, headers:{...cors,"content-type":"application/json"} });
    }
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data:{ user } } = await supabase.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error:"Сессия недействительна" }), { status:401, headers:{...cors,"content-type":"application/json"} });

    const body = await request.json();
    const orderId = String(body.order_id ?? "");
    if (!orderId) return new Response(JSON.stringify({ error:"payment order is required" }), { status:400, headers:{...cors,"content-type":"application/json"} });

    const { data: order, error } = await supabase
      .from("payment_orders")
      .select("*")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error || !order) return new Response(JSON.stringify({ error:"Платёжный заказ не найден" }), { status:404, headers:{...cors,"content-type":"application/json"} });
    if (order.status === "paid") return new Response(JSON.stringify({ error:"Заказ уже оплачен" }), { status:409, headers:{...cors,"content-type":"application/json"} });
    if (order.expires_at && new Date(order.expires_at).getTime() <= Date.now()) {
      return new Response(JSON.stringify({ error:"Срок создания платежа истёк" }), { status:410, headers:{...cors,"content-type":"application/json"} });
    }

    if (order.status === "processing" && order.provider_order_id) {
      const existingCheckout = String(order.provider_payload?.checkout_result?.checkout_url
        ?? order.provider_payload?.checkout_result?.payment_url
        ?? order.provider_payload?.checkout_result?.redirect_url
        ?? "");
      if (existingCheckout) {
        try {
          const safeUrl = safeCheckoutUrl(existingCheckout);
          return new Response(JSON.stringify({ checkout_url:safeUrl, order_id:orderId }), {
            status:200, headers:{...cors,"content-type":"application/json"}
          });
        } catch {
          return new Response(JSON.stringify({ error:"Сохранённая ссылка оплаты небезопасна. Создайте новый заказ." }), {
            status:502, headers:{...cors,"content-type":"application/json"}
          });
        }
      }
    }

    let result;
    try {
      result = await createPaymentAdapter(order.provider as Provider).create({
        orderId,
        amountMinor: order.amount_minor,
        currency: order.currency,
        purpose: order.purpose,
      });
    } catch (providerError) {
      return new Response(JSON.stringify({
        error: providerError instanceof Error ? providerError.message : "Платёжный провайдер недоступен"
      }), { status:503, headers:{...cors,"content-type":"application/json"} });
    }

    const orderUpdate = await admin.from("payment_orders").update({
      status:"processing",
      provider_order_id:result.providerOrderId,
      provider_payload:{...order.provider_payload,checkout_result:result.raw},
      updated_at:new Date().toISOString(),
    }).eq("id", orderId).eq("user_id", user.id);
    if (orderUpdate.error) {
      return new Response(JSON.stringify({ error:"Не удалось сохранить статус платежа" }), { status:500, headers:{...cors,"content-type":"application/json"} });
    }

    const transactionInsert = await admin.from("payment_transactions").insert({
      order_id:orderId,
      provider:order.provider,
      provider_transaction_id:result.providerOrderId,
      status:"processing",
      amount_minor:order.amount_minor,
      currency:order.currency,
      raw_payload:result.raw,
    });
    if (transactionInsert.error) {
      return new Response(JSON.stringify({ error:"Не удалось сохранить транзакцию" }), { status:500, headers:{...cors,"content-type":"application/json"} });
    }

    return new Response(JSON.stringify({ checkout_url:result.checkoutUrl, order_id:orderId }), {
      status:200, headers:{...cors,"content-type":"application/json"}
    });
  } catch (error) {
    return new Response(JSON.stringify({ error:error instanceof Error ? error.message : "Internal error" }), {
      status:500, headers:{...cors,"content-type":"application/json"}
    });
  }
});
