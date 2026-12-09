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
| `/booking`   | 4-step booking: package → date & time → details → review   |
| `/contact`   | Contact form + direct channels (email, Instagram)         |
| `/portfolio` | Sets by style, with a fullscreen viewer                   |
| `/faq`       | Bookings, pricing, delivery                               |
| `/links`     | Every link — socials, booking, portfolio, parent studio   |

## Packages & availability

- **Packages, add-ons and prices** live in `lib/packages.ts` — the pricing
  page, home page, booking wizard and API all read from it.
- **Weekly hours, notice and how far ahead** are set in the studio
  (`/studio/availability`), along with days off. The list of possible start
  times lives in `lib/availability.ts`. Requested and booked slots disappear
  from the public calendar automatically.

## The backend — run the business from `/studio`

Everything is tracked in Postgres: clients, bookings, invoices, payments and a
timeline per booking. The flow is automated end to end:

| Step | What happens automatically |
| --- | --- |
| Client books on `/booking` | Saved; you get an email; client gets a receipt |
| You tap **Accept** in the studio | Deposit invoice (30%, editable) emailed with a pay link |
| Client pays on `/pay/…` (card, Apple Pay, Google Pay via Stripe) | Booking confirmed; confirmation + calendar link to both of you |
| Day before the shoot | Client gets a reminder |
| You tap **Mark as shot** | Balance invoice emailed |
| Client pays balance | Marked paid in full; thank-you + Instagram review ask |
| Every morning (Vercel Cron) | Unpaid-invoice reminders (up to 3) and your daily digest |

### Accounts

Clients and you sign in at `/login` with **Google** or a **one-time email
link** (no passwords). Clients land on `/account`: their upcoming and past
shoots, invoices to pay, receipts and their details; the booking form fills
itself in for them. Anyone signing in with an owner email (`STUDIO_EMAILS`,
default `ENQUIRY_TO`) goes straight to the studio. The studio password still
works as a backup.

The studio also has manual bookings (for DMs/calls), extra invoices, mark-paid
for cash/bank transfer, reschedule, notes, client profiles, a money view and
CSV exports for your accountant.

### Environment variables (Vercel → Project → Settings → Environment Variables)

| Env var | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (Neon via the Vercel Marketplace, or Supabase). Tables create themselves. |
| `STUDIO_PASSWORD` | Optional backup password for `/studio` |
| `STUDIO_EMAILS` | Owner emails that open the studio when signing in (comma-separated; default `ENQUIRY_TO`) |
| `GOOGLE_CLIENT_ID` | "Sign in with Google" — OAuth client from Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | …and its secret. Authorised redirect URI: `https://www.shotbygafar.com/api/auth/google/callback` |
| `RESEND_API_KEY` | Email delivery via [Resend](https://resend.com) |
| `ENQUIRY_FROM` | Sender on your verified domain, e.g. `SHOTBYGAFAR <bookings@shotbygafar.com>` — needed to email clients |
| `ENQUIRY_TO` | Where your notifications go (default `contact@shotbygafar.com`) |
| `STRIPE_SECRET_KEY` | `sk_live_…` — online payments |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` from a webhook to `/api/stripe/webhook` (events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`) |
| `CRON_SECRET` | Any long random string — secures the daily automation |
| `BANK_DETAILS` | Optional: bank transfer details shown on invoices |
| `SITE_URL` | Optional: defaults to `https://www.shotbygafar.com` |

Without a database the booking form still works: requests are emailed (or
sent via a prefilled email) so nothing is lost.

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
| Deployment | Vercel                    |

## Getting Started

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

This repo ships a `vercel.json` (framework `nextjs`). To deploy:

1. Push this branch to GitHub.
2. In [Vercel](https://vercel.com/new), import `gafaraleshe/shotbygafar`.
3. Framework preset auto-detects **Next.js** — no extra config needed.
4. Deploy, then point the `shotbygafar.com` domain at the project.

Or from the CLI:

```bash
npx vercel        # preview
npx vercel --prod # production
```

## Contact

- Email: contact@shotbygafar.com
- Instagram: [@shot.by.gafar](https://www.instagram.com/shot.by.gafar/)
