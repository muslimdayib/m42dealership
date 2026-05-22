// Admin-only edge function: update an existing user's profile, role, or status.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface UpdateUserPayload {
  user_id: string;
  full_name?: string;
  email?: string;
  role?: "admin" | "manager" | "staff" | "accountant" | "viewer";
  is_active?: boolean;
  branch_id?: string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceKey || !anonKey) {
      console.error("[admin-update-user] Missing env vars");
      return jsonError("Server misconfiguration", 500);
    }

    // Verify caller is admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonError("Missing Authorization header", 401);

    const adminClient = createClient(supabaseUrl, serviceKey);

    // Verify JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !caller) {
      console.error("[admin-update-user] Auth failed:", authErr?.message);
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

    // Parse payload
    const body = (await req.json()) as UpdateUserPayload;
    console.log("[admin-update-user] Payload:", body);

    if (!body.user_id) return jsonError("user_id is required", 400);

    // Prevent admin from deactivating themselves
    if (body.user_id === caller.id && body.is_active === false) {
      return jsonError("Cannot deactivate your own account", 400);
    }

    // Update profile
    const profileUpdate: Record<string, any> = {};
    if (body.full_name !== undefined) profileUpdate.full_name = body.full_name;
    if (body.email !== undefined) profileUpdate.email = body.email;
    if (body.is_active !== undefined) profileUpdate.is_active = body.is_active;
    if (body.branch_id !== undefined) profileUpdate.branch_id = body.branch_id;

    if (Object.keys(profileUpdate).length > 0) {
      const { error: profileErr } = await adminClient
        .from("profiles")
        .update(profileUpdate)
        .eq("id", body.user_id);
      if (profileErr) {
        console.error("[admin-update-user] Profile update failed:", profileErr.message);
        return jsonError(`Profile update failed: ${profileErr.message}`, 500);
      }
    }

    // Update email in auth if changed
    if (body.email) {
      const { error: emailErr } = await adminClient.auth.admin.updateUserById(body.user_id, {
        email: body.email,
      });
      if (emailErr) {
        console.error("[admin-update-user] Auth email update failed:", emailErr.message);
        // Don't fail — profile was already updated
      }
    }

    // Update name in auth metadata
    if (body.full_name) {
      const { error: metaErr } = await adminClient.auth.admin.updateUserById(body.user_id, {
        user_metadata: { full_name: body.full_name },
      });
      if (metaErr) {
        console.error("[admin-update-user] Auth metadata update failed:", metaErr.message);
      }
    }

    // Update role if provided
    if (body.role) {
      if (!["admin", "manager", "staff", "accountant", "viewer"].includes(body.role)) {
        return jsonError(`Invalid role: ${body.role}`, 400);
      }
      await adminClient.from("user_roles").delete().eq("user_id", body.user_id);
      const { error: roleErr } = await adminClient.from("user_roles").insert({
        user_id: body.user_id,
        role: body.role,
      });
      if (roleErr) {
        console.error("[admin-update-user] Role update failed:", roleErr.message);
        return jsonError(`Role update failed: ${roleErr.message}`, 500);
      }
    }

    // Ban/unban in auth if is_active changed
    if (body.is_active !== undefined) {
      const { error: banErr } = await adminClient.auth.admin.updateUserById(body.user_id, {
        ban_duration: body.is_active ? "none" : "876000h", // ~100 years
      });
      if (banErr) {
        console.error("[admin-update-user] Ban toggle failed:", banErr.message);
      }
    }

    console.log("[admin-update-user] Success for user:", body.user_id);
    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[admin-update-user] Unhandled error:", (e as Error).message);
    return jsonError((e as Error).message, 500);
  }
});

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
