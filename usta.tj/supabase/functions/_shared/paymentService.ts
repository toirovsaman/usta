export type Provider = "dc" | "eskhata" | "alif" | "visa";

export interface PaymentCreateResult {
  providerOrderId: string;
  checkoutUrl: string;
  raw: unknown;
}

export interface PaymentService {
  create(order: {
    orderId: string;
    amountMinor: number;
    currency: string;
    purpose: string;
  }): Promise<PaymentCreateResult>;
  verifyWebhook(headers: Headers, body: string): Promise<{ valid: boolean; eventId: string | null }>;
  getStatus(providerOrderId: string): Promise<{ status: "pending"|"processing"|"paid"|"failed"|"cancelled"|"refunded"; raw: unknown }>;
}

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Payment provider is not configured: missing ${name}`);
  return value;
}

async function configuredPost(apiUrlName: string, secretNames: string[], path: string, payload: unknown) {
  const apiUrl = required(apiUrlName).replace(/\/$/, "");
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (secretNames.length === 1) headers.authorization = `Bearer ${required(secretNames[0])}`;
  if (secretNames.length === 2) {
    const basic = btoa(`${required(secretNames[0])}:${required(secretNames[1])}`);
    headers.authorization = `Basic ${basic}`;
  }
  const response = await fetch(`${apiUrl}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  let data: unknown;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!response.ok) throw new Error(`Provider rejected payment: ${response.status}`);
  return data as Record<string, unknown>;
}

function hmacHex(secret: string, body: string): Promise<string> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
    .then(key => crypto.subtle.sign("HMAC", key, encoder.encode(body)))
    .then(buffer => Array.from(new Uint8Array(buffer)).map(byte => byte.toString(16).padStart(2, "0")).join(""));
}

function constantTimeEqual(actual: string, expected: string): boolean {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

export function safeCheckoutUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Provider returned an invalid checkout URL");
  }
  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error("Provider returned an unsafe checkout URL");
  }
  return parsed.toString();
}

function getResult(result: Record<string, unknown>): PaymentCreateResult {
  const providerOrderId = String(result.provider_order_id ?? result.order_id ?? result.id ?? "");
  const checkoutUrl = String(result.checkout_url ?? result.payment_url ?? result.redirect_url ?? "");
  if (!providerOrderId || !checkoutUrl) throw new Error("Provider returned no payment order or checkout URL");
  return { providerOrderId, checkoutUrl, raw: result };
}

function genericAdapter(provider: Provider): PaymentService {
  const prefix = {
    dc: "DC",
    eskhata: "ESKHATA",
    alif: "ALIF",
    visa: "VISA_ACQUIRER",
  }[provider];
  const current = {
    api: `${prefix}_API_URL`,
    createPath: `${prefix}_CREATE_PATH`,
    statusPath: `${prefix}_STATUS_PATH`,
  };
  function ensureConfigured() {
    if (Deno.env.get(`${prefix}_ENABLED`) !== "true") {
      throw new Error(`Payment provider ${provider} is not enabled`);
    }
  }
  return {
    async create(order) {
      ensureConfigured();
      const secretNames = Deno.env.get(`${prefix}_AUTH_MODE`) === "basic"
        ? [`${prefix}_CLIENT_ID`, `${prefix}_CLIENT_SECRET`]
        : [`${prefix}_API_SECRET`];
      const result = await configuredPost(
        current.api,
        secretNames,
        required(current.createPath),
        {
        order_id: order.orderId,
        amount_minor: order.amountMinor,
        currency: order.currency,
        purpose: order.purpose,
        });
      return getResult(result);
    },
    async verifyWebhook(headers, body) {
      ensureConfigured();
      if (Deno.env.get(`${prefix}_WEBHOOK_MODE`) !== "hmac-sha256") {
        throw new Error(`Payment provider ${provider} webhook mode is not configured`);
      }
      const secret = required(`${prefix}_WEBHOOK_SECRET`);
      const signatureHeader = required(`${prefix}_WEBHOOK_SIGNATURE_HEADER`);
      const signature = headers.get(signatureHeader) ?? "";
      const expected = await hmacHex(secret, body);
      const valid = constantTimeEqual(signature.trim().toLowerCase(), expected);
      let parsed: Record<string, unknown> = {};
      try { parsed = JSON.parse(body); } catch {}
      return { valid, eventId: String(parsed.event_id ?? parsed.id ?? "") || null };
    },
    async getStatus(providerOrderId) {
      ensureConfigured();
      const apiUrl = required(current.api).replace(/\/$/, "");
      const headers: Record<string,string> = { "content-type":"application/json" };
      if (Deno.env.get(`${prefix}_AUTH_MODE`) === "basic") {
        headers.authorization = `Basic ${btoa(`${required(`${prefix}_CLIENT_ID`)}:${required(`${prefix}_CLIENT_SECRET`)}`)}`;
      } else {
        headers.authorization = `Bearer ${required(`${prefix}_API_SECRET`)}`;
      }
      const statusPath = required(current.statusPath).replace(/\/$/, "");
      const response = await fetch(`${apiUrl}${statusPath}/${encodeURIComponent(providerOrderId)}`, { headers });
      if (!response.ok) throw new Error(`Provider status check failed: ${response.status}`);
      const raw = await response.json();
      const value = String((raw as Record<string,unknown>).status ?? "").toLowerCase();
      const status = ["paid","refunded","cancelled","failed","processing"].includes(value) ? value as "paid"|"refunded"|"cancelled"|"failed"|"processing" : "pending";
      return { status, raw };
    },
  };
}

export function createPaymentAdapter(provider: Provider): PaymentService {
  return genericAdapter(provider);
}
