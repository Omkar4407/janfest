# Indian Music Group: website + Janfest tickets (one project)

One Next.js project, one Supabase database, one deployment.

| Address | What it is | Who sees it |
|---|---|---|
| `/` | The IMG website (plain HTML in `public/site/`) | everyone |
| `/venue` | Janfest venue plan with live seat availability | everyone |
| `/api/public/venue` | Seat states only (booked / reserved). No names, invoices or tickets | everyone |
| `/login` | Staff sign-in | staff |
| `/admin` | Ticket generator | staff |
| `/admin/tickets` | Every ticket: status, edit, download | staff |
| `/admin/venue` | Mark seats booked / reserved / available | staff |
| `/admin/scanner` | Entry scanner | staff |
| `/t/<code>` | What a ticket's QR opens (Accept / Reject at the gate) | staff |

Everything under `/admin`, `/t` and the private `/api` routes needs the `ADMIN_PASSWORD` login (`middleware.ts`).

## 1. Supabase (once)
1. Create a project at supabase.com.
2. **SQL Editor → New query**, paste all of `supabase/schema.sql`, **Run**. (Already set up earlier? Run `supabase/venue.sql` instead; it is safe to re-run.)
3. Optional, once: run `supabase/venue_seed.sql` to load the X (booked) and R (reserved) marks from the original venue sheet.
4. **Project Settings → API**: copy the **Project URL** and the **service_role** key.

## 2. Run locally
```bash
npm install
cp .env.example .env.local     # fill in the values
npm run dev                    # http://localhost:3000
```

## 3. Deploy on Vercel
1. Push this folder to GitHub, then **Add New → Project** on vercel.com and import it.
2. Add the environment variables from `.env.example`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD` (and `NEXT_PUBLIC_SITE_URL` before issuing real tickets).
3. Deploy. Point your domain at this one project.

## Where things live
- **Website:** `public/site/index.html`, `site.css`, `site.js`, `assets/`. Edit these like before. `next.config.mjs` serves them at `/`, `/assets/...`, `/site.css`, `/site.js`.
- **Venue plan:** the seat layout lives only in `lib/venue-layout.ts`; the public page loads it from `/venue-layout.js`. Which seats are booked or reserved is never in code: mark them once in `/admin/venue` and the website follows.
- **Seat status:** table `seat_marks` (hand marks) plus issued tickets. A seat with a ticket is always booked. Generating a ticket for a marked seat asks for "Reissue".
- **Prices, colours, ticket layout:** `lib/config.ts`. Invoice format `IMG/2627/S-O/0001` (type letter, O online / C cash, serial; every ticket gets its own number) is also there.
- **Image tooling:** `tools/*.py` (not deployed). They expect to run from `public/site/`, e.g. `cd public/site && python3 -I ../../tools/prep_assets.py`.

## Entry check (QR)
- Every ticket gets its own random QR. Scanning it with the phone camera opens `/t/<code>`.
- Staff sign in once on their phone (stays signed in 30 days). A valid, unchecked ticket shows the details with **Accept** / **Reject**; after one decision it is locked. Unknown codes show **INVALID TICKET**.
- The QR contains your site address, so set `NEXT_PUBLIC_SITE_URL` to the final domain before issuing real tickets.

## Notes
- The Supabase tables are locked (RLS on, no policies); only the server uses the service key. The public website never talks to Supabase directly.
- The register can be exported as CSV from Supabase (**Table Editor → tickets → Export**).
- `public/fonts/` holds Alegreya with lining numerals for the tickets.
