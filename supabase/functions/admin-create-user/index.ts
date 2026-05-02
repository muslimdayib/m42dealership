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
  role: "admin" | "manager" | "staff";
  branch_id?: string | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY")!;

    // 1. Verify caller is admin via their JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonError("Missing Authorization header", 401);
    }
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return jsonError("Not authenticated", 401);

    const { data: roleRows } = await userClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin");
    if (!roleRows || roleRows.length === 0) {
      return jsonError("Forbidden — admin only", 403);
    }

    // 2. Validate payload
    const body = (await req.json()) as CreateUserPayload;
    if (!body.email || !body.password || !body.full_name || !body.role) {
      return jsonError("Missing required fields", 400);
    }
    if (!["admin", "manager", "staff"].includes(body.role)) {
      return jsonError("Invalid role", 400);
    }
    if (body.password.length < 8) {
      return jsonError("Password must be at least 8 characters", 400);
    }

    // 3. Create user with service role
    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      user_metadata: { full_name: body.full_name },
    });
    if (createErr || !created.user) {
      return jsonError(createErr?.message ?? "Failed to create user", 400);
    }

    const newUserId = created.user.id;

    // 4. Profile row should already exist via handle_new_user trigger, but
    //    set the branch_id and ensure the role row is correct.
    if (body.branch_id) {
      await adminClient.from("profiles").update({ branch_id: body.branch_id }).eq("id", newUserId);
    }

    // Remove any auto-assigned role (handle_new_user only auto-assigns admin
    // to the very first user, but be defensive) and insert the requested one.
    await adminClient.from("user_roles").delete().eq("user_id", newUserId);
    const { error: roleErr } = await adminClient.from("user_roles").insert({
      user_id: newUserId,
      role: body.role,
    });
    if (roleErr) {
      return jsonError(`User created but role assignment failed: ${roleErr.message}`, 500);
    }

    return new Response(JSON.stringify({ ok: true, user_id: newUserId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return jsonError((e as Error).message, 500);
  }
});

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
