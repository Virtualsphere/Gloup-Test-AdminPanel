# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Gloup admin panel — React 19 + Vite SPA (JavaScript, no TypeScript) for administering a salon/partner booking platform. It is a pure frontend: all data comes from the Gloup backend API.

## Commands

```bash
npm run dev       # Vite dev server, host 0.0.0.0 port 5173 (pnpm run dev also works)
npm run build     # production build to dist/
npm run preview   # serve the built dist/
npm run lint      # eslint .
```

### End-to-end tests (Playwright)

```bash
npm run test:e2e          # run all tests headless (starts the dev server itself, or reuses one on :5173)
npm run test:e2e:ui       # Playwright UI mode
npm run test:e2e:report   # open the last HTML report
```

Config is [playwright.config.js](playwright.config.js); tests live in `tests/` as `*.spec.js`. Only the `chromium` project is configured. Tests are written one at a time as the user asks for them — **don't add test cases on your own**. There are no unit tests and CI does not run the e2e suite; other verification is `npm run lint` + `npm run build`. After a fresh clone, run `npx playwright install chromium` once to download the browser.

`npm run lint` currently reports ~159 warnings and **0 errors**. That is the expected baseline: `eslint.config.js` deliberately downgrades legacy style debt (`no-unused-vars`, `no-undef`, `react-hooks/exhaustive-deps`) to warnings so CI passes. Only introduce zero new *errors*; don't try to clear the warning backlog wholesale.

### Package manager

Both `pnpm-lock.yaml` and `package-lock.json` are committed. The Dockerfile prefers pnpm (`pnpm install --frozen-lockfile`) when `pnpm-lock.yaml` exists; CI (`ci.yml`) uses `npm ci`. **When changing dependencies, update both lockfiles** or the deployed build and the CI build diverge.

## Environment variables

Vite bakes `VITE_*` into the JS bundle **at build time**, so changing them requires a rebuild, not a restart.

| Var | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | axios baseURL + SSE endpoint + legacy image fallback |
| `VITE_IMAGE_BASE_URL` | image host |
| `VITE_GOOGLE_MAPS_KEY` | `@react-google-maps/api` (MapPicker) |

`.env` is **never committed** and API URLs are **not branch-specific in source**. GitHub Actions writes `.env` on the target server at deploy time from `ADMIN_UAT_*` / `ADMIN_PROD_*` secrets. For local work, copy `.env.example` to `.env.local`.

## Deployment

| Branch | Workflow | Target |
| --- | --- | --- |
| PR → `master` | `ci.yml` | lint + production build only |
| push `uat` | `ci.yml` + `deploy-uat.yml` | scp to UAT VM, `docker compose up -d --build` |
| push `master` | `deploy.yml` | ssh to GCP VM `gloup`, git pull, `docker compose up -d --build`, health check on :3001 → https://admin.gloup.in |

Both deploys build a Docker image (Node build stage → nginx runner) and serve `dist/` through `nginx.conf`, which has the SPA `try_files … /index.html` fallback.

## Architecture

### Auth

Token-based, stored in `localStorage` under the key `"token"` — there is no auth reducer in the store (`authSlice.js` exists and exports `loginUser`, but is **not registered in `store.js`**; components dispatch the thunk and read `localStorage` directly).

- [utils/api.js](src/utils/api.js) — the single axios instance. A request interceptor attaches the token as the **`adminauth`** header (not `Authorization`). A response interceptor clears the token and hard-redirects to `/auth` when the API returns `error.code === "Authentication Failed"`.
- [App.jsx](src/App.jsx) — the route gate reads `localStorage.getItem("token")` synchronously and `<Navigate>`s between `/auth` and `/`.
- Forgot password: the login page's **Forgot password?** button posts to `/admin/auth/forgot-password` with no body, because the panel has one admin account shared by several people. The backend emails a 30-minute, single-use link to one fixed admin mailbox (set on the server, never sent by the panel), and fails if it doesn't find exactly one active admin. The link opens `/reset-password?token=` ([ResetPassword.jsx](src/components/auth/ResetPassword.jsx)), which is reachable with or without a saved token and returns to `/auth` after the reset. The backend must not answer these routes with the `Authentication Failed` code, because the interceptor would redirect before the page could show the error.

### Routing and layout

[App.jsx](src/App.jsx) owns the chrome (Sidebar, Header, responsive/mobile state, `<Toaster>`, `<UseBookingSSE/>`) and delegates the page area to [routes/AppRoutes.jsx](src/routes/AppRoutes.jsx), where every page is `React.lazy`-imported behind one `<Suspense>`.

**Adding a page takes two edits**: a `<Route>` in [AppRoutes.jsx](src/routes/AppRoutes.jsx) and an entry in the `menuItems` array in [components/layout/Sidebar.jsx](src/components/layout/Sidebar.jsx) — either top level, or in the `children` of a `{ group, icon, children }` entry, which renders as a collapsible dropdown (Report Dashboard). A group opens by itself when it holds the current route. Pages receive their heading via a `title` prop from the route element.

### Redux

~24 domain slices in [redux/slices/](src/redux/slices/), all registered in [redux/store.js](src/redux/store.js). Every slice follows the same shape:

- `createAsyncThunk` per operation, calling the shared `api` instance.
- State `{ loading, error, success, <domainList> }` with `pending`/`fulfilled`/`rejected` cases in `extraReducers`.
- Errors normalized with `error.response?.data?.error?.message || error.message || "<fallback>"` and returned via `rejectWithValue`.
- A `reset<Domain>State` reducer.

Copy an existing slice (e.g. [categorySlice.js](src/redux/slices/categorySlice.js)) when adding one — consistency here matters more than improving the pattern in one place.

`redux-persist` is wired up but its `whitelist: ["class", "student"]` names slices that don't exist, so **nothing is actually persisted**. `serializableCheck` is disabled store-wide.

### API call conventions

Nearly every call is `api.post("/admin/app/...")` — including reads and deletes (110 POSTs vs 3 GETs). Most calls pass `withCredentials: false` per-call, overriding the instance's `withCredentials: true`. Follow the surrounding code rather than "correcting" the verb.

### Page composition pattern

A domain page is three files:

- `components/data/<Domain>.jsx` — container: dispatches thunks, holds `formData` + an `activeTab` (`"table"` | `"form"`) toggle, and passes handlers down.
- `components/table/<Domain>Table.jsx` — list rendering, search/filter/sort/pagination, CSV export.
- `components/form/<Domain>Form.jsx` — create/edit form.

[Category.jsx](src/components/data/Category.jsx) is a good reference. Mutations that involve images build a `FormData` and re-dispatch the list thunk on success.

> **`components/data/DataPage.jsx`, `DataTable.jsx`, and `DataForm.jsx` are dead scaffolding** from the Vite template era — hardcoded sample data, imported by nothing. Don't use them as a reference or extend them.

Detail pages live in `components/details/`, multi-step creation flows in `components/create/`.

### Shared helpers

- [hooks/useListUiState.js](src/hooks/useListUiState.js) — drop-in replacement for a cluster of `useState` list fields (page, search, filters, sort, view type), persisted in the `listUiState` Redux slice under a string key so the list survives navigating to a detail page and back. Used by [PartnerTable.jsx](src/components/table/PartnerTable.jsx), [UsersV2.jsx](src/components/data/UsersV2.jsx) and [BookingsByOrderDateV2.jsx](src/components/data/BookingsByOrderDateV2.jsx); prefer it for new list pages.
- [utils/format.js](src/utils/format.js) — `titleCase`, `pick` (first non-empty of several keys), `toDate` (moment or null), `rupees`, `downloadCsv`.
- [utils/userModel.js](src/utils/userModel.js) — pure mappers from the admin user APIs to what the V2 user pages render (`normalizeUser`, `buildUserProfile`, `spendSeries`). Its header lists which fields are confirmed against V1 and which `pick()` lists are still guesses.
- [utils/image.js](src/utils/image.js) — `getImageUrl()` resolves the several path shapes left over from the GCS migration (absolute URLs, `/store|/category|/banner` → `storage.googleapis.com/gloup-images`, legacy `/upload` → API base). Always route DB image paths through it.
- [utils/loyalty.js](src/utils/loyalty.js) — `LOYALTY_TIERS` and label formatters mirroring the backend's `loyalty_status` values.
- [utils/overall.js](src/utils/overall.js) + [common/OverallButton.jsx](src/components/common/OverallButton.jsx) — the "Overall" date filter, `OVERALL_FROM` (11 Jun 2026) to today. Every page with a date-range or period filter has the button beside its date controls; a period select lists "Overall" only while it is applied, like "Custom". A new page with a date filter should add it too. Pages with a single-day or single-month picker (V1 Invoices, both Monthly Reports) don't have it, because their APIs take one day or month.
- [utils/toast.js](src/utils/toast.js) — `showToast(id, …)` exists but almost nothing uses it; the de-facto convention is importing `toast` from `react-hot-toast` directly and passing a stable string `id` per action (e.g. `"addcategory-toast"`) so repeated submits replace rather than stack.
- [utils/googleMaps.js](src/utils/googleMaps.js) — `GOOGLE_MAPS_LOADER`, the one options object every `useLoadScript()` call must pass ([MapPicker.jsx](src/components/create/MapPicker.jsx) and the Deep User Insights and Salon Heatmap maps all do). The loader re-injects the Maps script, and warns, whenever the options differ from what is already on the page, so never inline your own `{ googleMapsApiKey, libraries }`. Use the functional `CircleF` / `OverlayViewF` / `MarkerF` variants: `main.jsx` runs `StrictMode`.

### V2 design ("New Pages" and the "Report Dashboard" dropdown)

Pages built 1:1 from approved mockups, living alongside the V1 pages under `*-v2` routes. They fall into three groups:

- **Redesigned list pages, kept as separate pages under the sidebar's "New Pages" divider.** They do *not* replace the V1 pages, which are unchanged at their original routes (`/bookings-by-order-date`, `/invoice`, `/monthly-report`, `/partner-subscriptions`, `/review`, `/allusers`, `/userdetails/:id`, `/bookings/:id`). The V2 pages are Bookings by Order Date V2 ([BookingsByOrderDateV2.jsx](src/components/data/BookingsByOrderDateV2.jsx), `/bookings-by-order-date-v2`), Invoices & Payouts V2 ([InvoicePayoutsV2.jsx](src/components/data/InvoicePayoutsV2.jsx), `/invoice-payouts-v2`), Monthly Report V2 ([MonthlyReportV2.jsx](src/components/data/MonthlyReportV2.jsx), `/monthly-report-v2`), Partner Subscriptions V2 ([PartnerSubscriptionsV2.jsx](src/components/data/PartnerSubscriptionsV2.jsx), `/partner-subscriptions-v2`), Reviews & Ratings V2 ([ReviewsRatingsV2.jsx](src/components/data/ReviewsRatingsV2.jsx), `/reviews-ratings-v2`), Users V2 ([UsersV2.jsx](src/components/data/UsersV2.jsx), `/users-v2`), User Details V2 ([UserDetailsV2.jsx](src/components/details/UserDetailsV2.jsx), `/user-details-v2/:id`, reached from the Users V2 rows and the analytics pages; no sidebar entry) and Booking Details V2 ([BookingDetailsV2.jsx](src/components/details/BookingDetailsV2.jsx), `/booking-details-v2/:id`, reached from the Bookings by Order Date V2 rows; no sidebar entry). They read live `*V2` admin endpoints, listed in each file's header, and link to each other (and from the Report Dashboard analytics pages) through the `*-v2` routes, not the V1 ones. Functions the V1 pages have are kept on the V2 pages: Bookings' Paid / Unpaid / All payment filter (More Filters > Payment), Users' `?min_bookings=N` (URL param plus a "Min. bookings" select under More Filters; the V1 dashboard's funnel and segments still link to `/allusers?min_bookings=`), and Booking Details V2's customer card, coupon and placed-at fields, filled from the customer's `getUserProfileV2` (found by phone when the booking has no user id).
- **Banner Management V2** ([BannerManagementV2.jsx](src/components/data/BannerManagementV2.jsx), `/banner-v2`, under **New Pages**) sits beside the V1 `/banner` page, which keeps its own list (active banners only). V2 lists every non-deleted banner per platform tab (User App / Partner App / Website) and works out Active / Scheduled / Expired / Inactive from `status` plus the optional `start_date` / `end_date`. Banner `status` is `active` | `inactive` (paused) | `deleted` (Delete); the apps get only active banners inside their schedule, ordered by `sort_order` (backend `core/utils/banners.js`). "Placement" is the banner `type` (Main / Section One / Section Two, website only). The preview's phone and browser chrome is sample content around the real banners. The page must fit one screen (tabs, KPI row, filter row, then table + preview + details side by side, 5 rows a page), so it passes ScaledCanvas `minScale={0.7}`: it keeps that layout, scaled to ~0.8 at 1366px with the sidebar open, and wraps only below ~920px of page width.
- **Send Marketing SMS V2** ([MarketingSMSV2.jsx](src/components/create/MarketingSMSV2.jsx), `/marketing-sms-v2`) is a separate page under the sidebar's **New Pages** divider, *not* a replacement: `/marketing` is still the V1 page ([Marketing.jsx](src/components/create/Marketing.jsx)) with Image / Video / SMS tabs, and its SMS tab is the V1 sheet-upload form ([MarketingSMS.jsx](src/components/create/MarketingSMS.jsx)). The V2 page is UI only: its segments and templates are demo data and **Send is not wired**, because the live `/sendmarketingsms` takes only an uploaded phone sheet plus a recipient type and sends that type's fixed DLT template. Its Image / Video tabs go to `/marketing`.
- **Report Dashboard** dropdown: 13 report/analytics mockups, separate pages under `*-v2` routes rather than replacements (Analytics Intelligence, Dashboard, User Dashboard & User Behavior, User Analytics Overview, User Analytics 360°, Deep User Insights, Behavior Analytics, Click & Interaction, Service / Booking / Salon Category Intelligence, Salon Heatmap, Partner Details). Each file's header comment names its data source, or says no endpoint exists yet. The pages without an endpoint are the ten analytics pages in `components/analytics/` and `components/dashboard/GrowthDashboardV2.jsx`: User Analytics Overview, User Analytics 360°, Deep User Insights, User Dashboard & User Behavior, Click & Interaction, Service Intelligence, Behavior Analytics, Salon Heatmap, Booking Intelligence, Salon Category Intelligence. The Deep User Insights and Salon Heatmap maps are real Google Maps, but the hotspots drawn on them are demo data. Partner Details V2 (`/partner-details-v2/:id`): the Overview tab is the mockup. The other nine tabs live in [PartnerDetailsTabs.jsx](src/components/details/PartnerDetailsTabs.jsx) and reuse the classic `PartnerDetails.jsx` backend: slots and holidays (Bookings tab), the services manager and stylists (Services), payout logs (Payouts). They also call the per-salon APIs of the Reviews / Invoices / Monthly Report / Partner Subscriptions pages. The date range and period control beside its page actions drives the Overview and Analytics tabs; a card's own dropdown changes only that card (its own `fetchPartnerCardOverviewV2` call, not stored in the slice), and changing the page filter puts every card back on it. Edit Salon (More Actions) opens Edit Salon V2 ([EditSalonV2.jsx](src/components/details/EditSalonV2.jsx), `/partner-details-v2/:id/edit`, no sidebar entry), the "Salon profile & business information" form mockup, which saves through the classic page's exported `savePartnerEdit()` (`/editpartner`; its `extra` argument carries the new fields). The mockup's profile fields (owner name, classification, offer status, ownership, billing, opening date, capacity, working hours, notes) are `Store` columns, sent under the keys listed in the file's header and returned in `/getallpartnerdetails` `store_details`. Working hours and days are display-only by the client's decision: they never feed slots, booking or the apps. Amenities come from the master list (`/getamenitylist`) and save to `StoreAminities`, the links the partner and user apps show. All these fields are optional (no `*`), because every salon starts with them blank. Against a backend that doesn't return a section's keys, a note at the top of the page names it. Delete Partner (More Actions) reuses the classic `DeleteConfirmationModal`. Classic modals are portalled to `<body>` so the scaled canvas doesn't trap them. The former User Analytics Dashboard page (`/user-analytics-v2`) was folded into User Analytics 360°: the cards 360° lacked are its cards 17–22, the ones it already had weren't copied twice, and the old route redirects to `/user-analytics-360-v2`.

- **Layout**: every V2 page wraps its content in [v2/ScaledCanvas.jsx](src/components/v2/ScaledCanvas.jsx) — a design-width canvas (`DESIGN_WIDTH`) scaled to the available width. Consequence: raising a page's px sizes (its `T` type-scale map) makes text *smaller* on screen, not bigger. Anything `position: fixed` (modals) must render outside `ScaledCanvas`, because a transformed ancestor traps fixed descendants. `index.css` sets `html { scrollbar-gutter: stable }`; without it a canvas about one screen tall shakes, because the window scrollbar coming and going changes the width the canvas scales to.
- **Wrapped layout on narrow screens**: every V2 page passes `minWidth={MIN_WIDTH}`, so the mockup layout is only shrunk to 0.92; below that the canvas takes the available width at full type size, gets `data-wrapped`, and the page grows taller instead. Pages re-flow their card rows with the `wrapped:` variant (defined in `index.css`) via `WRAP[n]` from [v2/tokens.js](src/components/v2/tokens.js), keyed by the row's card count (3 → 2 + 1 full width, 5 → 3 + 2, 7 → 4 + 3, 2 stacks). A row whose widest card can't take half a row uses `WRAP.wide` plus `WRAP_WIDE` on that card. Where a lone full-width card would look empty, the page's rows pair up across row boundaries instead: `WRAP_FLOW` on the canvas, `WRAP.flow` (`display: contents`) on the rows, `WRAP_WIDE` on rows that stay full width such as the KPIs (User Analytics Overview, Deep User Insights). Side rails become two columns with `wrapped:grid wrapped:grid-cols-2` (Bookings, Marketing SMS). Three mockups were drawn with smaller type than the rest (User Analytics 360°, Click & Interaction, Behavior Analytics); their `T` maps step up with `wrapped:text-[…]`, so the design-width layout is unchanged. Fixed-layout tables whose `<col>` widths add up to the design width sit in a `wrapped:overflow-x-auto` div and scroll sideways inside their card; the page itself never does. Toolbars of fixed-width filters get `wrapped:flex-wrap`. A new V2 page should do the same and be checked at 1366px with the sidebar open (page area ≈ 1063px).
- **V1 card grids**: Tailwind's `sm:`…`2xl:` breakpoints measure the window, not the page area, which is 256px narrower with the sidebar open. A grid of small cards should key to the page's width with a container query (`@container` on the page root, `@4xl:` / `@min-[…]:` on the grid), as [AnalyticsIntelligence.jsx](src/components/analytics/AnalyticsIntelligence.jsx) does.
- **Line height**: `index.css` gives `<body>` a fixed `line-height: 24px`, and arbitrary sizes like `text-[11px]` don't override it, so small text gets a 24px line box and rows/cards come out far taller than the mockup. Put `leading-snug` on the page's `ScaledCanvas` (the analytics pages and Partner Details V2 do), `leading-none` where a row must hug its cells (`HeatGrid` labels), and give a `<td>` that holds an inline element its own `text-[…]` class — a 16px strut inflates the row.
- **Third-party widgets that read the pointer** (maps) go inside `<Unscaled>` (exported from ScaledCanvas.jsx; it fills its positioned parent). Under the canvas's `transform: scale(s)` Google Maps pans by `s×` the cursor's travel and zooms about the wrong point; `<Unscaled>` lays the widget out at true screen pixels instead. `useCanvasScale()` ([v2/canvasScaleContext.js](src/components/v2/canvasScaleContext.js)) returns `s` for sizing overlays to match the canvas type. Google's logo and attribution are drawn at true screen size, so a legend or zoom control laid over the map in canvas space must clear them by a fixed number of screen pixels (`bottom: Math.ceil(36 / s)`), not a fixed canvas offset.
- **App-bar content**: pages render their title / search / bell into Header.jsx through `<PageHeaderPortal>` ([layout/PageHeaderSlot.jsx](src/components/layout/PageHeaderSlot.jsx)); the provider wraps the layout in App.jsx. Don't draw a second header row inside the canvas.
- **Shared kit**: [v2/ui.jsx](src/components/v2/ui.jsx) — `Card`, `SectionTitle`, `CardHeader`, `Chip`, `Select`, `SalonLogo`; metrics and charts: `KpiTile` (optional sparkline or `footer`), `Delta`, `Sparkline`, `Meter`, `Donut`, `HeatGrid` (labels on top or `labelsAt="bottom"`; blank labels allowed, so a 24-column grid can name every fourth) / `RampLegend`, `LegendDot`; controls and tiles: `Segmented` (Men's / Women's / All, % / Count), `InsightTile`; app bar: `HeaderBell`, `HeaderSearch`, `HeaderSelect`, `HeaderButton`, `LiveStamp` — and [v2/tokens.js](src/components/v2/tokens.js) (`CARD`, `CHART_AXIS`, `CHART_TOOLTIP`, `initials`, `toSpark`, `rampColor`). Components take the size class from the page's own `T` map; a page whose variant differs wraps the shared one (`const Chip = (p) => <BaseChip size=… {...p} />`) rather than copying it. `Delta` colours by meaning, not direction (`good`), because the mockups do (a falling rage-click count is drawn red).
- **Placeholders kept on purpose**: the notification bell counts, ⌘K hints and "Live Data · Updated" stamps are static mockup values with no backend behind them; the design deliberately keeps them.

### Real-time

[components/data/UseBookingSSE.jsx](src/components/data/UseBookingSSE.jsx) is mounted once in the layout (despite the `Use*` name it is a rendered component, not a hook). It opens an `EventSource` to `/admin/app/bookings/sse` with the token as a **query param** (EventSource can't set headers), reconnects every 5s on error, and handles two event types: `LIVE_STATS` (dispatched into `dashboardSlice`) and `NEW_BOOKING` (browser Notification + toast). Notification permission is requested on mount in `App.jsx`.

### Styling

Tailwind CSS v4 via the `@tailwindcss/vite` plugin — **no `tailwind.config.js` and no `postcss.config.js`**. Everything is `@import "tailwindcss"` plus CSS custom properties in [index.css](src/index.css). Styling is inline utility classes; `App.css` is empty.

Charts use `recharts`, icons come from both `lucide-react` and `react-icons`, and dates from both `moment` and `date-fns` — match whatever the file already imports.
