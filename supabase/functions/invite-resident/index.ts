import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed." }, { status: 405, headers: corsHeaders });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!url || !anonKey || !serviceRoleKey || !authorization) {
    return Response.json({ error: "Invite service is not configured." }, { status: 500, headers: corsHeaders });
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) {
    return Response.json({ error: "Sign in before inviting a resident." }, { status: 401, headers: corsHeaders });
  }

  const { data: profile, error: profileError } = await userClient
    .from("profiles").select("is_admin, approved").eq("id", user.id).single();
  if (profileError || !profile?.is_admin || !profile.approved) {
    return Response.json({ error: "Only an approved administrator can invite residents." }, { status: 403, headers: corsHeaders });
  }

  let input: { phone?: string; email?: string; password?: string; fullName?: string; villaNumber?: string; role?: string };
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400, headers: corsHeaders });
  }
  const phone = input.phone?.trim();
  const email = input.email?.trim();
  const password = input.password;
  const fullName = input.fullName?.trim();
  const villaNumber = input.villaNumber?.trim();
  const role = input.role;
  if (!phone || phone.length > 16 || !/^\+[1-9]\d{7,14}$/.test(phone) || !email || email.length > 320 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fullName || fullName.length > 60 ||
      (role !== "admin" && (!villaNumber || villaNumber.length > 24)) ||
      !password || password.length < 8 || password.length > 128 ||
      !["owner", "renter", "admin"].includes(role ?? "")) {
    return Response.json({ error: "Enter valid email and mobile numbers, name, account type, and initial password (at least 8 characters); residents also need a villa number." }, { status: 400, headers: corsHeaders });
  }

  const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    email_confirm: true,
    password,
    user_metadata: {
      full_name: fullName,
      phone,
      villa_number: role === "admin" ? "" : villaNumber,
      requested_role: role === "renter" ? "renter" : "owner",
      contact_email: email,
    },
  });
  if (error) {
    return Response.json({ error: error.message }, { status: 400, headers: corsHeaders });
  }
  if (!data.user) {
    return Response.json({ error: "Invitation was not created." }, { status: 502, headers: corsHeaders });
  }
  if (role === "admin") {
    const { error: promotionError } = await adminClient
      .from("profiles")
      .update({ is_admin: true, approved: true, requested_villa_number: "" })
      .eq("id", data.user.id);
    if (promotionError) {
      const { error: cleanupError } = await adminClient.auth.admin.deleteUser(data.user.id);
      const detail = cleanupError
        ? ` Admin promotion failed and the new Auth account could not be removed: ${cleanupError.message}`
        : "";
      return Response.json({ error: `Administrator account could not be promoted: ${promotionError.message}.${detail}` }, { status: 500, headers: corsHeaders });
    }
  }
  return Response.json({ created: true, userId: data.user.id }, { headers: corsHeaders });
});
