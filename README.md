# CerulixLabs

A static store: plain HTML, CSS and JavaScript, no build step. Pushing to `main` updates the live site.

| To change | Edit |
| --- | --- |
| Products, prices, ingredients | `js/catalog.js` |
| Payment link, order webhook, accounts, offer, business details | `js/config.js` |
| Terms, privacy, shipping, refunds, FAQ | `js/pages.js` |
| Photos | `img/products/<slug>.webp`, 800 x 900 (the serum is `cerulix-serum.webp`) |

## Turning on real orders

Checkout is in test mode: nothing is sent and nobody is charged. It goes live when all of these are done.

1. In `js/config.js`, set `checkout.paymentUrl` to your hosted payment page. It can contain `{order}`, `{total}`, `{cents}` and `{email}`.
2. Set `checkout.webhookUrl`, `checkout.orderEmail`, or both. The webhook gets each order as JSON before the customer pays. It must accept JSON sent from a browser (CORS), so test it first. If it fails, the customer is asked to email the order to `orderEmail`.
3. In `js/catalog.js`, give the serum its final ingredients and directions, exactly as on the printed label, and delete `sample: true`.
4. Set your payment page to send customers back to `https://your-domain/#order-received`.

Before you announce it:

- Fill in `legal` in `js/config.js`, have the legal pages reviewed, then set `draft: false`.
- Set `offer.active` to `false` unless you want to give a free serum with every one sold.
- Place one real order yourself and check that it arrives.
- Compare the amount paid with the order before you ship. Prices on a static page can be altered in the browser.

Never put a secret key in these files. Everything here is public.

## Turning on real customer accounts

Accounts run in demo mode until Supabase is connected. Demo accounts live only in the browser that made them, and no email is sent. Guests can always check out without an account.

1. Create a project at supabase.com. In **SQL Editor**, paste all of `supabase/schema.sql` and run it. It creates the address and order tables, and the rules that stop customers seeing each other's data.
2. In `js/config.js`, under `accounts`, paste the project URL and the **anon** or **publishable** key. Those are safe to publish. Never use the `service_role` or secret key: the site refuses it, but it would already be public.
3. In Supabase, under **Authentication > URL Configuration**, set the Site URL to your site's address, ending in `/`, and add the same address to Redirect URLs. Password reset links need this.
4. Under **Authentication**, connect your own email sender (custom SMTP). Supabase's built-in one is only for testing: it sends very few emails, and only to members of your project team.
5. Set the minimum password length there to 8, to match the sign-up form.
6. Sign up, reset your password and place a test order yourself. Then check that all of it shows in Supabase.

A customer's order history shows what they submitted. It does not prove they paid. You can change an order's `status` to `paid` or `shipped` in the Supabase table editor, and the customer will see it.

`js/vendor/` holds an unmodified copy of the Supabase library, loaded only once Supabase is connected.

## Adding a product

Only skincare with `forSale: true`, `ingredients` and `directions` can be ordered. Everything else is a placeholder.
