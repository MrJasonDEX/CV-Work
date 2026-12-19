// Retired: TavernStack now reconciles GBP bank transfers through Revolut Pro.
Deno.serve((_req: Request) => new Response(
  JSON.stringify({ error: "This Stripe webhook has been retired. TavernStack billing uses Revolut Pro bank transfers." }),
  { status: 410, headers: { "Content-Type": "application/json" } },
));
