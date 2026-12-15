# WhatsApp messages: setup

The site sends two kinds of WhatsApp messages through Meta's WhatsApp Business Platform (Cloud API), set up at business.facebook.com:

- **Order updates** (Utility). The customer gets a message when the order is confirmed (paid online, or cash on delivery), and again when it is packed, shipped and delivered. These go to the mobile number given at checkout.
- **Cart reminder** (Marketing). In the cart, a shopper can type their WhatsApp number and tap **Remind me**. If they have not ordered an hour later, they get **one** reminder with a button that brings the same cart back. Reminders go out only between 09:00 and 21:00 IST and only within 48 hours of saving the cart. Each number gets at most one reminder in 7 days, and nothing is sent once the person has stopped marketing messages from VedikCare. Numbers are deleted after 30 days.

Nothing is sent until `WHATSAPP_ENABLED=true`. While it is off, the cart doesn't ask for a number, and no page or email mentions WhatsApp.

Code: [server/whatsapp.ts](../server/whatsapp.ts) (the API call and the messages), [server/cart-reminders.ts](../server/cart-reminders.ts), [routes/cart/remind.ts](../routes/cart/remind.ts), [routes/cron/cart-reminders.ts](../routes/cron/cart-reminders.ts) and [src/components/cart/CartReminder.tsx](../src/components/cart/CartReminder.tsx).

## 1. Meta account (the client, at business.facebook.com)

1. **Business portfolio.** Use the one for Vedik Nutra (OPC) Pvt. Ltd., or create it. Start **Business verification** (Settings → Security centre). Verification raises the sending limit and lets the display name show.
2. **Phone number.** WhatsApp Manager → Phone numbers → Add. The number must not be in use on the normal WhatsApp or WhatsApp Business app. To keep a number that is already on the WhatsApp Business app, choose the option to connect the existing app number ("coexistence") when Meta offers it. Display name: **VedikCare**.
3. **Payment method.** WhatsApp Manager → Overview → Add payment method. Meta charges for each template message delivered. The India rate is roughly ₹0.9 for marketing and ₹0.1–0.2 for utility; check Meta's current rate card.
4. **App.** At developers.facebook.com, create an app (type **Business**), add the **WhatsApp** product, and link it to the WhatsApp Business Account. Under WhatsApp → API Setup, copy the **Phone number ID** (not the phone number itself).
5. **Permanent token.** Business settings → Users → System users → Add (Admin). Assign it the app and the WhatsApp account (full control). Then click **Generate token**: pick the app, set expiry to **Never**, and tick `whatsapp_business_messaging` and `whatsapp_business_management`. The token is shown only once.

## 2. Message templates (WhatsApp Manager → Message templates → Create)

Create all five templates **exactly** as below, with language **English** (code `en`). If you pick "English (US)", also set `WHATSAPP_TEMPLATE_LANG=en_US`. The names must match. The text can be reworded, but each template must keep the same number of `{{…}}` values in the same order, and each button must stay the **first** button. Approval usually takes minutes, sometimes up to 24 hours.

Every "View order" button is a **Visit website** button with a **Dynamic** URL `https://www.vedikcare.in/order/{{1}}`. Example value: `https://www.vedikcare.in/order/AbC123xYz`.

### `vc_order_confirmed` (Category: Utility)

> Hi {{1}}, thank you for your order!
>
> Your VedikCare order {{2}} is confirmed: {{3}}.
> Amount: {{4}}.
>
> We'll message you here when it is on its way.

Examples: {{1}} `Priya` · {{2}} `VC-1042` · {{3}} `2 boxes of VedikCare Protein Powder` · {{4}} `₹4,478.40 (paid)`. Button: **View order**.

### `vc_order_packed` (Utility)

> Hi {{1}}, your VedikCare order {{2}} is packed and will be handed to the courier soon.

Examples: `Priya`, `VC-1042`. Button: **View order**.

### `vc_order_shipped` (Utility)

> Hi {{1}}, your VedikCare order {{2}} is on its way with {{3}}. Tracking number: {{4}}.
>
> The courier may ask for an OTP sent by SMS to this number at delivery.

Examples: `Priya`, `VC-1042`, `Shadowfax`, `SF123456789`. Button: **Track order**, same dynamic URL.

### `vc_order_delivered` (Utility)

> Hi {{1}}, your VedikCare order {{2}} has been delivered. Enjoy your shake!
>
> If anything is not right, write to us at contact@vedikcare.in.

Examples: `Priya`, `VC-1042`. Button: **View order**.

### `vc_cart_reminder` (Category: Marketing)

> Your VedikCare cart is waiting
>
> You left VedikCare Protein Powder (Chocolate) in your cart: 28 single-serve sachets in every box, with free delivery.
>
> Tap below to pick up where you left off.

Footer: `You asked for this reminder on vedikcare.in`
Button 1: **Visit website**, text **Complete my order**, **Dynamic** URL `https://www.vedikcare.in/checkout?cart={{1}}`, example `https://www.vedikcare.in/checkout?cart=1`. The value is the number of boxes. Opened on a phone with an empty cart, the link fills the cart with that many boxes.
Button 2 (optional): **Marketing opt-out** ("Stop promotions").

## 3. Turn it on (Vercel → Settings → Environment Variables, Production)

| Variable | Value |
|---|---|
| `WHATSAPP_TOKEN` | the System User token from step 1.5 |
| `WHATSAPP_PHONE_NUMBER_ID` | from step 1.4 |
| `WHATSAPP_TEMPLATE_LANG` | only if the templates are not `en` |
| `WHATSAPP_ENABLED` | `true`, set only once all five templates are approved |

Then:

1. **Run the database migration** `supabase/migrations/20261215000001_cart_reminders.sql`, with `npx supabase db push` against the production project.
2. **Redeploy.** The cart reads `WHATSAPP_ENABLED` at build time.
3. **Check the schedule.** Project → Schedules should list `cart-reminders`, hourly from 09:00 to 20:00 IST. It uses the existing `CRON_SECRET`.
4. **Test.**
   - Place a cash-on-delivery order with your own number. Admin → the order → Activity should say "WhatsApp sent (order confirmed)".
   - Add to cart, tap **Remind me** with your number, and wait. The reminder comes on the first hourly run after an hour has passed, between 09:00 and 21:00 IST.

If a message does not go out, the order's Activity in the admin says why: "WhatsApp NOT sent" plus the reason (not on WhatsApp, template not approved, token expired, …). Order updates are tried once. A cart reminder that failed for a reason on our side (token, template, billing) is tried again the next hour while the 48 hours last.

## Rules to keep (DPDP Act and WhatsApp policy)

- Never send a cart reminder to a number the shopper did not type into the cart with **Remind me**. The checkout mobile number is for order updates only.
- The consent words are in [src/shared/cart-reminder.ts](../src/shared/cart-reminder.ts). The cart shows them, and the database stores them with the time of consent. If you change what the reminder does, change the words too.
- Meta is listed as a processor in the privacy notice while WhatsApp is on (see [dpdp.md](dpdp.md)).
