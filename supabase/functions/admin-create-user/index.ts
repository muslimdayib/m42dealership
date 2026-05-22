// Admin-only edge function: create a new user with a role + branch.
// Called by an authenticated admin from the Users page. Uses the service role
// key server-side to call the Auth Admin API.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CreateUserPayload {
  email: string;
  password: string;
  full_name: string;
  role: "admin" | "manager" | "staff" | "accountant" | "viewer";
  branch_id?: string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // ── Environment variables ──────────────────────────────────────────
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceKey) {
      console.error("[admin-create-user] Missing env vars:", {
        hasUrl: !!supabaseUrl,
        hasServiceKey: !!serviceKey,
      });
      return jsonError("Server misconfiguration — missing environment variables", 500);
    }

    // The anon key is auto-provided by Supabase as SUPABASE_ANON_KEY
    // (NOT SUPABASE_PUBLISHABLE_KEY — that was a bug)
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!anonKey) {
      console.error("[admin-create-user] Missing SUPABASE_ANON_KEY");
      return jsonError("Server misconfiguration — missing anon key", 500);
    }

    // ── 1. Verify caller is admin via their JWT ──────────────────────
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("[admin-create-user] No Authorization header");
      return jsonError("Missing Authorization header", 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      console.error("[admin-create-user] Auth failed:", userErr?.message);
      return jsonError("Not authenticated", 401);
    }
    console.log("[admin-create-user] Caller:", user.id, user.email);

    // Check admin role using service role client (bypasses RLS)
    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: roleRows, error: roleCheckErr } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin");

    if (roleCheckErr) {
      console.error("[admin-create-user] Role check failed:", roleCheckErr.message);
      return jsonError("Failed to verify admin role", 500);
    }
    if (!roleRows || roleRows.length === 0) {
      console.error("[admin-create-user] Caller is not admin:", user.id);
      return jsonError("Forbidden — admin only", 403);
    }

    // ── 2. Validate payload ──────────────────────────────────────────
    const body = (await req.json()) as CreateUserPayload;
    console.log("[admin-create-user] Payload:", { ...body, password: "***" });

    if (!body.email || !body.password || !body.full_name || !body.role) {
      return jsonError("Missing required fields (email, password, full_name, role)", 400);
    }
    if (!["admin", "manager", "staff", "accountant", "viewer"].includes(body.role)) {
      return jsonError(`Invalid role: ${body.role}`, 400);
    }
    if (body.password.length < 8) {
      return jsonError("Password must be at least 8 characters", 400);
    }

    // ── 3. Create auth user with service role ────────────────────────
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: { full_name: body.full_name },
    });
    if (createErr || !created.user) {
      console.error("[admin-create-user] Auth createUser failed:", createErr?.message);
      return jsonError(createErr?.message ?? "Failed to create auth user", 400);
    }

    const newUserId = created.user.id;
    console.log("[admin-create-user] Auth user created:", newUserId);

    // ── 4. Upsert profile (trigger may have already created it) ─────
    const { error: profileErr } = await adminClient.from("profiles").upsert({
      id: newUserId,
      full_name: body.full_name,
      email: body.email,
      branch_id: body.branch_id || null,
    }, { onConflict: "id" });

    if (profileErr) {
      console.error("[admin-create-user] Profile upsert failed:", profileErr.message);
      // Don't fail — the trigger may have created the profile
    }

    // ── 5. Set the correct role ─────────────────────────────────────
    // Remove any auto-assigned role from handle_new_user trigger
    await adminClient.from("user_roles").delete().eq("user_id", newUserId);

    const { error: roleErr } = await adminClient.from("user_roles").insert({
      user_id: newUserId,
      role: body.role,
    });
    if (roleErr) {
      console.error("[admin-create-user] Role insert failed:", roleErr.message);
      return jsonError(`User created but role assignment failed: ${roleErr.message}`, 500);
    }

    console.log("[admin-create-user] Success — user:", newUserId, "role:", body.role);
    return new Response(JSON.stringify({ ok: true, user_id: newUserId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[admin-create-user] Unhandled error:", (e as Error).message, (e as Error).stack);
    return jsonError((e as Error).message, 500);
  }
});

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
