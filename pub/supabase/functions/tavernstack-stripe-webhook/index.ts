Deno.serve((_req: Request) => new Response(JSON.stringify({
  error: "Stripe payments are not used by TavernStack. This webhook endpoint is retired.",
}), {
  status: 410,
  headers: { "Content-Type": "application/json" },
}));
