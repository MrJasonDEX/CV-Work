# TavernStack platform administration

Platform admin: https://alljason.co.uk/pub/admin.html  
Customer billing: https://alljason.co.uk/pub/billing.html

## Add a customer venue

1. Sign in with a platform-admin account.
2. Open **Customers & subscriptions**.
3. Enter the venue name and owner's email.
4. Choose a starting plan and create the customer workspace.
5. TavernStack creates the workspace, makes the nominated user its owner and starts the plan trial.
6. New customers receive an account invitation. Existing accounts are linked to the new venue.

Creating a workspace does not collect payment.

## Revolut Pro bank-transfer billing

TavernStack uses manual GBP bank-transfer billing through the platform owner's Revolut Pro account. There is no Stripe checkout, automatic card billing or automatic Revolut transaction feed.

1. The venue owner/admin opens **Billing** from the workspace.
2. They create a payment request for the assigned plan.
3. TavernStack displays the amount, billing period and unique payment reference alongside the Revolut bank details and Revolut payment link.
4. The customer sends the transfer and includes the exact reference.
5. The platform owner checks the incoming transaction in Revolut Pro.
6. In **Platform admin → Billing setup**, the owner confirms the matching payment request.
7. TavernStack atomically marks the request paid, activates the subscription period, records the platform audit event and issues an immutable payment receipt.
8. The venue owner/admin can view and print the receipt from the Billing page. The print view can be saved as PDF.

Never confirm a transfer from a screenshot, email notification or customer claim. Verify the funds have actually arrived and match the amount and reference.

Payment requests are GBP only and support monthly or annual plans. A venue can have only one pending request at a time. Expired requests cannot activate a subscription. Bank transfers do not renew automatically; customers must make each payment manually.

The current receipt is a payment receipt, not a VAT invoice. Do not describe it as a VAT invoice or add VAT until the platform's legal business identity, VAT status and invoice requirements have been confirmed.

## Manage subscriptions

Use the venue's **Manage** action to assign a plan, set a manual status, update billing email, set a trial/period end date and add an internal note. Manual changes are for complimentary access, support and agreed exceptions; they do not prove that a bank transfer has arrived.

## Customer-owned AI keys

Each venue manages its own OpenAI or Gemini key at:

https://alljason.co.uk/pub/ai-settings.html

Keys are encrypted in Supabase Vault. TavernStack stores a secret reference and a four-character hint; the full key is not returned to the browser. The venue pays its AI provider directly.

The workspace **AI tools** screen supports stock delivery, product catalogue, supplier invoice, rota, compliance schedule, maintenance incident, management report and customer feedback tasks. AI output is a draft. Stock, catalogue and rota drafts can be transferred into the existing review screens; a human must correct and approve them before operational records change.

## Security notes

- Never put service-role, Revolut, OpenAI or Gemini secrets in GitHub, chat, source files or browser storage.
- Never confirm a bank transfer until it has been checked in Revolut Pro.
- Do not treat a payment receipt as a VAT invoice.
- AI source text may be sent to the venue's selected provider. Avoid unnecessary personal or sensitive staff/customer data.
- Platform actions are recorded in the platform audit log where supported.
