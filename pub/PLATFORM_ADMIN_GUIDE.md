# TavernStack platform administration

Platform admin URL: https://alljason.co.uk/pub/admin.html

## Add a customer venue

1. Sign in to TavernStack with a platform-admin account.
2. Open **Customers & subscriptions**.
3. Under **Add a customer**, enter the venue name and the owner's email address.
4. Choose the starting plan and select **Create customer workspace**.
5. TavernStack creates the workspace, assigns the nominated user as its workspace owner and creates the plan's trial subscription.
6. If the email is new to TavernStack, Supabase sends an account invitation. The customer follows it to set their password. If the account already exists, it is linked to the new venue.

The customer is not charged by this step. It starts the trial defined by the selected plan.

## Manage subscriptions

Use the **Manage** action beside a venue to assign a plan, set a manual status, update the billing email, set a period/trial end date and add an internal note.

Manual subscription records do not take payment. Use this for complimentary access, negotiated/manual billing or temporary account administration.

For a Stripe-managed subscription, the manual editor is intentionally blocked from overwriting Stripe state. Use the billing portal or the cancellation action instead.

## Activate Stripe payments

Stripe credentials are not stored in the repository or browser.

1. Create or open the TavernStack Stripe account and start in test mode.
2. In the Stripe Dashboard, copy the test-mode secret key.
3. In Supabase, open **Edge Function Secrets** for the TavernStack project and add:
   - `STRIPE_SECRET_KEY` — Stripe test-mode secret key (`sk_test_...`).
   - `STRIPE_WEBHOOK_SECRET` — signing secret from the webhook endpoint (`whsec_...`).
4. In Stripe, add this webhook endpoint:

   `https://jtuujmfivkmwezwsckxm.supabase.co/functions/v1/tavernstack-stripe-webhook`

5. Subscribe the endpoint to:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
   - `invoice.paid`
6. Return to **Platform admin → Billing setup** and select **Test Stripe connection**.
7. In **Plans & pricing**, select **Sync to Stripe** for each active plan. This creates the Stripe product/price for that plan.
8. Open a venue under **Customers & subscriptions**, choose its plan and select **Generate customer checkout link**. Copy the link and send it to the customer. Do not pay through the link using the platform owner's own account.

When the customer completes checkout, Stripe's signed webhook updates the venue subscription. Check the venue status in the admin console.

When ready to take real payments, replace the test secret with the live secret and create/configure the live-mode webhook endpoint. Test-mode and live-mode products, prices and webhook secrets are separate.

## Customer-owned AI keys

Each venue manages its own AI provider key at:

https://alljason.co.uk/pub/ai-settings.html

The venue owner or workspace admin chooses OpenAI or Gemini, saves the API key, selects a supported model and enables AI. Keys are encrypted in Supabase Vault. TavernStack stores only a secret reference and a four-character hint; the full key is not returned to the browser.

## Security notes

- Never paste Stripe or AI secret keys into GitHub, chat, source files or browser storage.
- Do not use a Stripe live key until test-mode checkout and webhook updates have been verified.
- Do not manually edit Stripe-managed subscription records.
- Platform actions are recorded in the platform audit log where the action is supported.
