# SHOTBYGAFAR 📸

> Photography · Videography · Cinematography — capturing moments that tell
> your story. Portraits, weddings, events, and brand content across the UK.
> Part of **Gaffy Studios Ltd**.

Same index-card / graph-paper design language as
[gaffystudios.com](https://gaffystudios.com) and
[gafaraleshe.com](https://www.gafaraleshe.com), on a black canvas — tuned for
the SHOTBYGAFAR photography brand, with a portfolio of sets from
[@shot.by.gafar](https://www.instagram.com/shot.by.gafar/). Dark by default,
with a light/dark theme tab.

## Pages

| Route        | Purpose                                                   |
| ------------ | --------------------------------------------------------- |
| `/`          | Home — intro, selected work, process, services, packages, FAQ |
| `/services`  | Disciplines, what we shoot, and how a shoot works         |
| `/pricing`   | Packages, add-ons, and rates (links through to booking)   |
| `/booking`   | Booking enquiry form (date, shoot type, package, details) |
| `/contact`   | Contact form + direct channels (email, phone, WhatsApp)   |
| `/portfolio` | Sets by style, with a fullscreen viewer                   |
| `/faq`       | Bookings, pricing, delivery                               |
| `/links`     | Every link — socials, booking, portfolio, parent studio   |

## Booking & contact forms

`/booking` and `/contact` post to `/api/booking` and `/api/contact`
(`worker/`). Delivery is **best-effort and self-contained**:

- **With email configured** — set `RESEND_API_KEY` (and optionally
  `ENQUIRY_TO` / `ENQUIRY_FROM`) and enquiries are emailed via
  [Resend](https://resend.com); the visitor sees a confirmation.
- **Without it** — the route still validates and responds, and the form
  falls back to a pre-filled **mailto / WhatsApp** message so no enquiry is
  lost. Nothing is required to run the site.

| Env var          | Default                         | Purpose                    |
| ---------------- | ------------------------------- | -------------------------- |
| `RESEND_API_KEY` | —                               | Enables email delivery     |
| `ENQUIRY_TO`     | `contact@shotbygafar.com`       | Where enquiries are sent   |
| `ENQUIRY_FROM`   | `SHOTBYGAFAR <onboarding@resend.dev>` | Verified sender      |

Edit packages/rates in `app/pricing/page.tsx` and services in
`app/services/page.tsx`.

## Hermite Flow (bookings → invoices + CRM)

Booking enquiries are also forwarded to **Hermite Flow** (Gaffy Studios' CRM +
invoicing, at flow.hermitelabs.com). When configured, each booking creates a
CRM record, a client, and a draft invoice from the package price — and can email
it via Resend. Delivery is best-effort: if Hermite Flow is down, the enquiry
email still goes out. See `lib/hermite.ts`.

Manage the pipeline in-house at **`/studio`** (a read-only CRM backed by the
Hermite Flow API; the API key stays server-side behind `/api/studio`).

| Env var                 | Default | Purpose                                                    |
| ----------------------- | ------- | ---------------------------------------------------------- |
| `HERMITE_FLOW_API_URL`  | —       | Hermite Flow origin, e.g. `https://flow.hermitelabs.com`   |
| `HERMITE_FLOW_API_KEY`  | —       | Owner API key (`ifk_live_…`) from Settings → Integrations  |
| `HERMITE_FLOW_AUTO_SEND`| `false` | `true` to email the invoice on booking (else draft only)   |
| `STUDIO_TOKEN`          | —       | Access code that unlocks `/studio` (required to enable it) |

> Legacy `INVOICEFLOW_API_URL` / `INVOICEFLOW_API_KEY` are accepted as fallbacks.

## Portfolio

`/portfolio` (and the home page's selected work) shows sets of photos by
style — concerts, events, birthdays, football, lifestyle, nightlife and
brand. Each set is one Instagram post:

- `lib/portfolio.ts` lists the sets: the post's shortcode, a title and a
  context line taken from its caption, and optionally which slides to show.
- The photos are WebP exports of each post's slides in
  `public/portfolio/<shortcode>/` (`NN.webp` full size, `NN-sm.webp` for
  grids), listed with their sizes in `lib/portfolio-media.ts`.
- Any frame opens the fullscreen viewer
  (`components/portfolio/Viewer.tsx`): a side-by-side carousel on desktop,
  swipe-up on phones, with every style a tap away.

## Tech Stack

| Layer      | Tool                      |
| ---------- | ------------------------- |
| Framework  | Next.js 16 (App Router)   |
| Styling    | Tailwind CSS v4           |
| Animation  | Framer Motion             |
| Icons      | lucide-react + inline SVG |
| Deployment | Cloudflare Workers        |

## Getting Started

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Deployment

The site is static: `next build` writes it to `out/`, and a small Cloudflare
Worker (`worker/index.ts`) serves it with the `/api/*` endpoints.
Cloudflare builds and deploys every push to the default branch (Workers &
Pages → `shotbygafar` → Settings → Build).

- `npm run dev`: develop
- `npm run preview`: build and run the Worker locally
- `npm run deploy`: build and deploy from your computer (`npx wrangler login` first)

Set the variables above as Worker secrets: `npx wrangler secret put RESEND_API_KEY`.

## Contact

- Email: contact@shotbygafar.com
- Phone / WhatsApp: +44 788 265 5541
- Instagram: [@shot.by.gafar](https://www.instagram.com/shot.by.gafar/)
