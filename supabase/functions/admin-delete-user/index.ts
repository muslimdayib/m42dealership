// Admin-only edge function: delete a user (auth + profile + roles cascade).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceKey || !anonKey) {
      console.error("[admin-delete-user] Missing env vars");
      return jsonError("Server misconfiguration", 500);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonError("Missing Authorization header", 401);

    const adminClient = createClient(supabaseUrl, serviceKey);

    // Verify JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !caller) {
      console.error("[admin-delete-user] Auth failed:", authErr?.message);
      return jsonError("Not authenticated", 401);
    }

    // Check admin role
    const { data: adminRoles } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id)
      .eq("role", "admin");
    if (!adminRoles || adminRoles.length === 0) {
      return jsonError("Forbidden — admin only", 403);
    }

    const body = await req.json();
    const targetUserId = body.user_id;
    if (!targetUserId) return jsonError("user_id is required", 400);

    // Prevent self-deletion
    if (targetUserId === caller.id) {
      return jsonError("Cannot delete your own account", 400);
    }

    console.log("[admin-delete-user] Deleting user:", targetUserId);

    // Delete from auth — this cascades to profiles & user_roles via FK ON DELETE CASCADE
    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(targetUserId);
    if (deleteErr) {
      console.error("[admin-delete-user] Auth delete failed:", deleteErr.message);
      return jsonError(`Failed to delete user: ${deleteErr.message}`, 500);
    }

    console.log("[admin-delete-user] User deleted:", targetUserId);
    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[admin-delete-user] Unhandled error:", (e as Error).message);
    return jsonError((e as Error).message, 500);
  }
});

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
