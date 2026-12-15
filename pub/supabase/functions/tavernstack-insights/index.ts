import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://alljason.co.uk",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" }
});
const uuid = (value: unknown) => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const sum = (rows: any[], key: string) => rows.reduce((n, row) => n + Number(row[key] || 0), 0);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (origin && origin !== "https://alljason.co.uk" && origin !== "https://www.alljason.co.uk") {
    return json({ error: "Origin not allowed." }, 403);
  }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("authorization");
  const apiKey = req.headers.get("apikey");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest";
  if (!authorization || !apiKey || !supabaseUrl) return json({ error: "Your TavernStack session could not be verified." }, 401);
  if (!geminiKey) return json({ error: "The AI provider key has not been configured. Add GEMINI_API_KEY to Supabase Edge Function secrets to activate TavernStack Insights." }, 503);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const workspaceId = body?.workspace_id;
  const venueId = body?.venue_id;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!uuid(workspaceId) || !uuid(venueId) || question.length < 3 || question.length > 1200) {
    return json({ error: "Choose a venue and enter a question of 3–1,200 characters." }, 400);
  }

  const headers = { apikey: apiKey, Authorization: authorization, "Content-Type": "application/json" };
  const rest = supabaseUrl.replace(/\/$/, "") + "/rest/v1/";
  const read = async (path: string) => {
    const response = await fetch(rest + path, { headers });
    if (!response.ok) throw new Error("Your account cannot access one of the requested data sources.");
    return await response.json();
  };
  const write = async (path: string, payload: unknown) => {
    const response = await fetch(rest + path, { method: "POST", headers: { ...headers, Prefer: "return=minimal" }, body: JSON.stringify(payload) });
    if (!response.ok) throw new Error("Unable to record assistant usage.");
  };

  try {
    const authResponse = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", { headers });
    if (!authResponse.ok) return json({ error: "Please sign in again to use TavernStack Insights." }, 401);
    const authUser = await authResponse.json();
    const memberRows = await read("workspace_members?select=role&workspace_id=eq." + workspaceId + "&user_id=eq." + authUser.id + "&limit=1");
    if (!memberRows.length) return json({ error: "You do not have access to this workspace." }, 403);
    const usageSince = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const recentUsage = await read("ai_usage_events?select=id&workspace_id=eq." + workspaceId + "&user_id=eq." + authUser.id + "&created_at=gte." + usageSince + "&limit=20");
    if (recentUsage.length >= 20) return json({ error: "You've reached the limit of 20 Insights questions per hour. Please try again later." }, 429);
    await write("ai_usage_events", { workspace_id: workspaceId, user_id: authUser.id, model, request_chars: question.length });
    const role = String(memberRows[0].role || "staff");
    const isManager = ["owner", "admin", "manager"].includes(role);
    const venueRows = await read("venues?select=id,name&workspace_id=eq." + workspaceId + "&id=eq." + venueId + "&limit=1");
    if (!venueRows.length) return json({ error: "That venue does not belong to this workspace." }, 403);

    const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const now = new Date().toISOString();
    const common = "workspace_id=eq." + workspaceId + "&venue_id=eq." + venueId;
    const [sales, stock, products, waste, events, maintenance] = await Promise.all([
      read("daily_sales?select=sales_date,gross_sales,refunds,discounts,cost_of_sales,cash_total,card_total&" + common + "&sales_date=gte." + since + "&order=sales_date.desc&limit=90"),
      read("stock_levels?select=product_id,quantity&" + common + "&limit=1000"),
      read("products?select=id,name,unit_cost,reorder_level,par_level,category&workspace_id=eq." + workspaceId + "&active=eq.true&limit=1000"),
      read("waste_records?select=waste_type,quantity,total_cost,occurred_at&" + common + "&occurred_at=gte." + new Date(Date.now() - 30 * 86400000).toISOString() + "&limit=500"),
      read("pub_events?select=title,event_type,starts_at,status&" + common + "&starts_at=gte." + now + "&status=neq.cancelled&order=starts_at&limit=12"),
      read("maintenance_jobs?select=title,priority,status,reported_at&" + common + "&status=not.in.(completed,cancelled)&limit=100")
    ]);

    const productMap = new Map(products.map((p: any) => [p.id, p]));
    const stockRows = stock.map((x: any) => {
      const p: any = productMap.get(x.product_id) || {};
      return { name: p.name || "Unlabelled product", quantity: Number(x.quantity || 0), reorder_level: Number(p.reorder_level || 0), unit_cost: Number(p.unit_cost || 0) };
    });
    const lowStock = stockRows.filter((x: any) => x.quantity <= x.reorder_level && x.reorder_level > 0);
    const wasteByType = Object.fromEntries([...new Set(waste.map((x: any) => x.waste_type))].map((type: any) => [type, waste.filter((x: any) => x.waste_type === type).length]));
    const salesSummary = {
      days_with_sales: sales.length,
      gross_sales_gbp: Number(sum(sales, "gross_sales").toFixed(2)),
      refunds_gbp: Number(sum(sales, "refunds").toFixed(2)),
      discounts_gbp: Number(sum(sales, "discounts").toFixed(2)),
      cost_of_sales_gbp: Number(sum(sales, "cost_of_sales").toFixed(2)),
      estimated_gross_profit_gbp: Number((sum(sales, "gross_sales") - sum(sales, "refunds") - sum(sales, "discounts") - sum(sales, "cost_of_sales")).toFixed(2)),
      cash_total_gbp: Number(sum(sales, "cash_total").toFixed(2)),
      card_total_gbp: Number(sum(sales, "card_total").toFixed(2))
    };
    const context: any = {
      venue: venueRows[0].name,
      period: "Last 30 days unless a future date is shown",
      sales: salesSummary,
      stock: { active_products: products.length, stock_lines: stockRows.length, low_stock_count: lowStock.length, low_stock_products: lowStock.slice(0, 25) },
      waste: { records: waste.length, estimated_cost_gbp: Number(sum(waste, "total_cost").toFixed(2)), records_by_type: wasteByType },
      upcoming_events: events,
      open_maintenance_jobs: maintenance.length,
      maintenance_items: maintenance.slice(0, 15)
    };

    if (isManager) {
      const [clockings, profiles, expenses] = await Promise.all([
        read("staff_clockings?select=user_id,clock_in,clock_out,break_minutes&" + common + "&clock_in=gte." + new Date(Date.now() - 30 * 86400000).toISOString() + "&limit=1000"),
        read("employee_profiles?select=user_id,hourly_rate&workspace_id=eq." + workspaceId + "&active=eq.true&limit=500"),
        read("expense_records?select=gross_amount,status,category&" + common + "&expense_date=gte." + since + "&limit=500")
      ]);
      const rates = new Map(profiles.map((p: any) => [p.user_id, Number(p.hourly_rate || 0)]));
      let hours = 0, wageEstimate = 0, openClockings = 0;
      for (const c of clockings) {
        if (!c.clock_out) { openClockings++; continue; }
        const h = Math.max(0, (new Date(c.clock_out).getTime() - new Date(c.clock_in).getTime()) / 3600000 - Number(c.break_minutes || 0) / 60);
        hours += h; wageEstimate += h * (rates.get(c.user_id) || 0);
      }
      context.workforce = { completed_clockings: clockings.length - openClockings, open_clockings: openClockings, recorded_hours: Number(hours.toFixed(2)), estimated_gross_wages_gbp: Number(wageEstimate.toFixed(2)), estimate_excludes_tax_pension_holiday_and_overtime_rules: true };
      context.expenses = { records: expenses.length, gross_total_gbp: Number(sum(expenses, "gross_amount").toFixed(2)), unpaid_gbp: Number(expenses.filter((x: any) => ["unpaid", "overdue"].includes(x.status)).reduce((n: number, x: any) => n + Number(x.gross_amount || 0), 0).toFixed(2)) };
    }

    const system = "You are TavernStack Insights, an operations analyst for UK pubs. Answer the user's question using only the supplied venue data. Do not invent numbers, missing integrations, trends, or causes. Say when the data is incomplete. Use GBP and UK spelling. Distinguish recorded figures from estimates. For wages, state that estimates exclude tax, pension, holiday and overtime rules. Never provide legal, tax or employment-law conclusions. Give a short direct answer followed by practical next steps where useful. Do not reveal user IDs or personal information. Context JSON: " + JSON.stringify(context);
    const aiResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(geminiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: question }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 900 } })
    });
    if (!aiResponse.ok) {
      const detail = await aiResponse.text();
      console.error("TavernStack AI provider error", aiResponse.status, detail.slice(0, 400));
      return json({ error: "The AI service could not complete that request. Check the provider key and model configuration." }, 502);
    }
    const result = await aiResponse.json();
    const answer = (result?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("\n").trim();
    if (!answer) return json({ error: "The AI service returned an empty answer. Try a more specific question." }, 502);
    return json({ answer, context_period: "30 days", model });
  } catch (error) {
    console.error("TavernStack Insights error", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "Unable to analyse venue data." }, 500);
  }
});
