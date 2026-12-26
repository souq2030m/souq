# Souq Point – WhatsApp Service Rules

## Mandatory Development Rules

These rules are mandatory for all stages of WhatsApp service development within **Souq Point**. They must **never** be bypassed or violated when implementing new features.

---

## 1. Integration Method

- Use official WhatsApp links only: `https://wa.me/` (and, when the merchant selects **WhatsApp App Mode** to avoid WhatsApp Web reloads, the official `whatsapp://send?phone=...&text=...` OS deep link strictly derived from a validated `https://wa.me/` URL — approved by project owner).
- Open WhatsApp conversations with a pre-filled message only.
- The merchant must manually press the **Send** button.
- Automatic or background message sending is strictly prohibited.
- WhatsApp Web Automation is strictly prohibited.
- Unofficial WhatsApp APIs and libraries are strictly prohibited.
- Simulating the WhatsApp application or bypassing its security mechanisms is prohibited.

---

## 2. Merchant Account Protection

- Never request or store WhatsApp passwords.
- Never store WhatsApp login sessions or Cookies.
- Never send messages without manual merchant intervention.
- Never guarantee that an account will not be banned.

---

## 3. Customer Protection

- Marketing messages require prior customer consent.
- Provide customers with a marketing opt-out option.
- Respect all **Do Not Contact** requests.
- Prohibit the use of purchased or unauthorized contact lists.
- Prevent misleading, spam, or abusive messages.
- Prevent inappropriate repeated marketing messages.

---

## 4. Usage Controls

- Maintain a log of WhatsApp link openings.
- Record message preparation activities.
- Detect repeated messaging attempts and display warnings.
- Provide a **Do Not Contact (Suppression) List**.
- Display alerts for unusual usage patterns.
- Never claim that a message was sent or read merely because a WhatsApp link was opened.

---

## 5. Multi-Store Architecture

- Each store must have independent WhatsApp settings.
- Each store must have its own templates, customers, and activity logs.
- Data belonging to one store must never be accessible to another store.
- Verify user permissions before every operation.
- Enforce strict tenant data isolation at both the server and database levels.

---

## 6. Message Management

- Allow merchants to create and edit message templates.
- Support dynamic variables such as:
  - Customer Name
  - Order Number
  - Order Total
  - Tracking URL
  - Product Name
  - Product URL
- Validate phone numbers before generating WhatsApp links.
- Properly URL-encode Arabic and English message content.
- Never include sensitive information in shared URLs.

---

## 7. Service Limitations

The free WhatsApp service is limited to:

- Preparing messages.
- Opening WhatsApp conversations.
- Sharing products and links.
- Generating QR Codes.
- Managing message templates.
- Creating merchant follow-up reminders.
- Recording merchant activity within Souq Point.

Do **not** implement an inbox that claims to receive or send WhatsApp messages directly inside Souq Point unless an officially supported integration is implemented.

---

## 8. Development Rules

- Inspect the existing project before making any changes.
- Never delete or replace existing functionality.
- Never modify the database without reviewing the impact.
- Do not modify files or modules outside the WhatsApp scope.
- Maintain compatibility with all existing stores.
- Validate all inputs and handle errors properly.
- Never commit API keys, credentials, or secrets to GitHub.
- Use environment variables for secrets whenever required.

---

## 9. Mandatory Testing

Before approving any update, test the following:

- Correct WhatsApp link generation (`https://wa.me/`).
- Proper Arabic and English text encoding.
- Phone number validation.
- Multi-store data isolation (`store_id`).
- User permission enforcement.
- Prevention of inappropriate repeated operations.
- Compliance with the Do Not Contact (Suppression) List.
- Existing functionality remains unaffected.

---

## 10. Non-Negotiable Development Policy

This document is the mandatory reference for all developers and Cursor AI working on the WhatsApp service.

Before implementing any new feature:

1. Review these rules.
2. Verify that the proposed feature does not conflict with them.
3. Never implement any feature that violates these rules.
4. If a conflict exists, stop and request project owner approval.
5. Update relevant tests and documentation whenever a new feature is added.

---

## Highest Priority

> **Highest Priority:** Protect merchant accounts and customer data, maintain Souq Point stability, and preserve all existing system functionality.
>
> **IMPORTANT:** These rules must remain in effect throughout all future development and updates.

---

## Linked Permanent Enforcement & UI References

- **Permanent Cursor Rule:** `.cursor/rules/whatsapp-service-rules.mdc` (`alwaysApply: true`)
- **UI Design References (WhatsApp Center):** `designs/Store_Dashboard_UIUX/WhatsApp_Center_UIUX/`
  - `01-whatsapp-center-overview.jpg` — Overview (KPIs, Activity, Usage by Type, Orders Needing Follow-up, Customers to Follow Up, Upcoming Reminders, Quick Actions)
  - `02-whatsapp-center-create-message.jpg` — Create Message (Recipient, Message Details, Variables, Options, Preview, Open in WhatsApp)
  - `03-whatsapp-center-customers.jpg` — Customers (Stats, Filters, Customer Table, Customer Details)
  - `04-whatsapp-center-customer-followups.jpg` — Customer Follow-ups (Stats, Category Tabs, Follow-ups Table, Follow-up Details, Open in WhatsApp)
  - `05-whatsapp-center-product-sharing.jpg` — Product Sharing (Choose Products, Compose Message, Preview, Quick Share, QR Code, Manual Send Note)
