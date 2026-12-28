# CerulixLabs

A static store: plain HTML, CSS and JavaScript, no build step. Pushing to `main` updates the live site.

| To change | Edit |
| --- | --- |
| Products, prices, ingredients | `js/catalog.js` |
| Payment link, order webhook, offer, business details | `js/config.js` |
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

## Adding a product

Only skincare with `forSale: true`, `ingredients` and `directions` can be ordered. Everything else is a placeholder.
