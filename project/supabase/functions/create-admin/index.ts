import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const { data: existingUser, error: checkError } = await supabaseAdmin.auth.admin.listUsers();

    const adminExists = existingUser?.users.some(u => u.email === 'admin@school.com');

    if (adminExists) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Admin account already exists",
          email: "admin@school.com"
        }),
        {
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: "admin@school.com",
      password: "Admin123!",
      email_confirm: true,
      user_metadata: {
        name: "Администратор",
      },
    });

    if (authError) {
      throw authError;
    }

    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({
        role: "admin",
        name: "Администратор"
      })
      .eq("id", authData.user.id);

    if (profileError) {
      throw profileError;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Admin account created successfully",
        email: "admin@school.com",
        password: "Admin123!",
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
