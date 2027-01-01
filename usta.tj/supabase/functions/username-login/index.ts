import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: cors });

  try {
    const { username, password } = await req.json();
    const normalized = String(username || "").trim().replace(/^@/, "").toLowerCase();
    const secret = String(password || "");
    if (!/^[a-z0-9_]{3,32}$/.test(normalized) || !secret || secret.length > 256) {
      return new Response(JSON.stringify({ error: "Неверное имя пользователя или пароль." }), { status: 400, headers: cors });
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    if (!url || !serviceKey || !anonKey) throw new Error("Auth service is not configured");

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: profile, error: lookupError } = await admin
      .from("profiles").select("email").ilike("username", normalized).maybeSingle();

    if (lookupError || !profile?.email) {
      return new Response(JSON.stringify({ error: "Неверное имя пользователя или пароль." }), { status: 401, headers: cors });
    }

    const tokenResponse = await fetch(url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": anonKey, "Authorization": "Bearer " + anonKey },
      body: JSON.stringify({ email: profile.email, password: secret }),
    });
    const session = await tokenResponse.json();
    if (!tokenResponse.ok || !session.access_token || !session.refresh_token) {
      return new Response(JSON.stringify({ error: "Неверное имя пользователя или пароль." }), { status: 401, headers: cors });
    }

    return new Response(JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: session.expires_in,
      token_type: session.token_type,
    }), { status: 200, headers: cors });
  } catch (_error) {
    return new Response(JSON.stringify({ error: "Не удалось выполнить вход. Повторите попытку." }), { status: 500, headers: cors });
  }
});
