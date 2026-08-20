# The Flour Shop 🎂

A full e-commerce website for a cake &amp; dessert bakery, built with plain **HTML, CSS and JavaScript only** — no framework, no build step, no backend server. It's modeled on the UX patterns from the Huckberry feature list (sticky header, mega-menu navigation, cart/checkout flow, profile dashboard, AI-style chat assist, per-product reviews, accessibility panel, newsletter capture, responsive design, performance-conscious assets) and extended with a full set of features you'd expect from a real cake shop.

## Running it

There's no build step. Any static file server works:

```bash
cd cakehouse
python3 -m http.server 8000
# then open http://localhost:8000
```

Or just open `index.html` directly in a browser — everything works from the filesystem too, since there are no server calls.

To publish it, upload the whole folder to any static host (GitHub Pages, Netlify, Vercel, S3, your own web server, etc.) — it's just static files.

## How data persistence works

There is **no backend and no database**. Every piece of dynamic data — accounts, login sessions, saved addresses, saved (mock) payment methods, the cart, the wishlist, orders and their statuses, and product reviews — is stored in the browser's `localStorage` via `js/storage.js`. That means:

- Data persists across page loads and browser restarts, but only on the device/browser it was created on.
- Clearing browser data (or using a different browser/incognito window) wipes it.
- There's nothing to deploy or host beyond static files — this is intentional, per the brief.

**Security note:** account passwords are run through a simple non-cryptographic hash before being stored (see the comment at the top of `js/storage.js`) — that's obfuscation, not real security, since there's no server to do this properly. Payment "methods" only ever store a card brand and last 4 digits; no real payment is processed anywhere. Please don't reuse a real password on this demo.

## Project structure

```
cakehouse/
├── index.html              Home page
├── shop.html                Catalog with filters, sort, search
├── product.html              Product detail (size/flavor/personalization, reviews)
├── cart.html / checkout.html / order-confirmation.html
├── login.html / register.html
├── account.html              Dashboard: overview, orders + tracking, addresses,
│                              payment methods, wishlist, profile settings
├── blog.html / blog-post.html   "The Journal" editorial content
├── about.html / contact.html / faq.html / shipping.html / privacy.html / terms.html
├── 404.html
├── css/style.css             Full design system
├── js/data.js                 Product catalog, blog posts, testimonials, FAQ (static content)
├── js/storage.js               localStorage-backed "database" (users, cart, orders, reviews…)
├── js/ui.js                    Shared header/footer/cart drawer/search/chat/accessibility/etc.
└── images/                     Empty by default — see images/README.txt to add real photos
```

## Feature list

From the reference site brief, adapted to a cake shop:

- Sticky header with search, account and cart, plus a hover mega-menu for categories
- Full-catalog search (header dropdown + dedicated results page)
- Cart drawer + dedicated cart page, streamlined single-page checkout
- Responsive layout with a mobile hamburger menu down to small phones
- Newsletter signup (popup + footer + homepage banner) with a promo code
- Lightweight, dependency-free front end (no frameworks, no build step)
- Full account system: register/login, profile dashboard, order history with
  a simulated status tracker (Placed → Baking → Out for Delivery → Delivered),
  saved addresses, saved (mock) payment methods, wishlist/favorites
- Chat bubble "AI assist" widget with rule-based answers for common questions,
  available any time of day
- Per-product review system (star ratings + written reviews, submit your own)
- Careful, readable typography and color contrast
- An accessibility panel (footer) with text-size steps, high-contrast mode,
  a dyslexia-friendly font toggle, underline-links mode, extra line spacing,
  and a bold focus-outline mode

Plus extras beyond the original list: promo codes, delivery date/time-slot
picking vs. in-store pickup, order notes, a "Journal" blog section, FAQ/About/
Contact/Shipping/Privacy/Terms pages, and a custom 404 page.

## Extending it

- **Products:** edit the `PRODUCTS` array in `js/data.js`.
- **Categories:** edit `CATEGORIES` in `js/data.js`.
- **Blog posts:** edit `BLOG_POSTS` in `js/data.js`.
- **Promo codes:** edit `PROMO_CODES` in `js/storage.js` (demo codes: `WELCOME10`, `SWEET15`, `FLOUR20`).
- **Real photos instead of emoji art:** see `images/README.txt`.
- **A real backend:** if you outgrow the "everything in the browser" model
  (e.g. you want orders visible across devices, real payments, or real email),
  the cleanest path is to keep this front end and swap `js/storage.js`'s
  localStorage calls for `fetch()` calls to a real API — the rest of the site
  already treats `Store.*` as the single data boundary, so that's the only
  file that needs to change shape.
