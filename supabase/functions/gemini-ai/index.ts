import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type"
};

Deno.serve(async request => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authorization = request.headers.get("Authorization");
    if (!authorization) {
      throw new Error("Missing authorization");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!supabaseUrl || !supabaseAnonKey || !geminiKey) {
      throw new Error("Server configuration is incomplete");
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: { Authorization: authorization }
      }
    });
    const { data: authData, error: authError } =
      await supabase.auth.getUser();
    if (authError || !authData.user) {
      throw new Error("Unauthorized");
    }

    const body = await request.json();
    const prompt = String(body.prompt || "").slice(0, 30000);
    if (!prompt) throw new Error("Missing prompt");

    const parts = [{ text: prompt }];
    if (body.audioBase64) {
      parts.push({
        inline_data: {
          mime_type: String(body.mimeType || "audio/mp4"),
          data: String(body.audioBase64)
        }
      });
    }

    const generationConfig = body.structuredOutput
      ? { responseMimeType: "application/json" }
      : {};
    const model = "gemini-3.5-flash-lite";
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        `${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiKey
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || `HTTP ${response.status}`);
    }

    const text = data.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "")
      .join("\n")
      ?.trim();
    return new Response(JSON.stringify({ text }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      }
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error"
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      }
    );
  }
});
