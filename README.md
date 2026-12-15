# Sympleshot

Formerly Content Playground. The app is branded Sympleshot (plan the month, shoot it in a day); file names, storage keys and the GitHub Pages address keep the original Content Playground names so existing plans, backups and sign-in links keep working.

## Brand

Brand colors and fonts follow the Sympleshot brand guide v1.0: ink #1F1B16, cream #FFF8EC, record red #FF4D2E (one main action per screen), golden hour #FFC23D, sage #8FB996; Bricolage Grotesque for headings and Inter for body text. The logo, reversed logo and favicon are embedded as SVG in `src/index.html` and `src/cloud.js`; brand overrides live at the end of `src/style.css`.

A browser-based content planning studio. No package installation is required.

## Project structure

```text
src/                         Editable web app source
  index.html
  style.css
  app.js
scripts/build.py             Builds the web app and delivery files
dist/                        Generated web app for static hosting
.openai/hosting.json          Hosting configuration (serves dist/)
outputs/
  Content Playground/        Standalone app and user instructions
    Content Playground.html
    START HERE.txt
  releases/                  Downloadable ZIP
  previews/                  Planner preview image
```

## Open the planner

Open [Content Playground.html](outputs/Content%20Playground/Content%20Playground.html) in your browser. This file is self-contained apart from optional Google Fonts. Its existing location has been preserved.

Plans are stored in the browser on your device. Keep using the same browser and file location, and use the app's Backup feature before changing either.

## Make changes

Edit the files in `src/`, then run from the project root:

```sh
python3 scripts/build.py
```

This refreshes `dist/`, the standalone HTML, and `outputs/releases/Content Playground.zip`. Edit the standalone user instructions in `outputs/Content Playground/START HERE.txt`; the build includes them in the ZIP. Generated HTML changes should be made in `src/` so the next build preserves them.

To preview the web version locally:

```sh
python3 -m http.server 8000 --directory dist
```

Visit http://localhost:8000. The hosted version and standalone file may have separate browser storage; use Backup and Restore to transfer plans.

## Automatic inspiration covers

Pasting a public inspiration URL in a content brief or the inspiration library starts a cover lookup. YouTube uses its public thumbnail URL; direct JPG, PNG and WebP links are used as images. Other pages use Microlink's public metadata endpoint, which receives the pasted URL and has a daily free quota. No API key or installation is required. Restricted posts, including some Instagram links, may not provide an accessible cover.

Uploaded images take priority. Use **Fetch cover from link** to retry an unavailable or expired image, or upload a screenshot. Link covers are remote images and require network access; uploaded images remain stored locally. Covers are included in the export markup and backups, but remote images may expire or be blocked by the source.

## Accounts, private plans and teams

Cloud account support is prepared in `src/cloud.js` and activates when `src/cloud-config.js` has a Supabase Project URL and public publishable key. Until configured, the existing local planner keeps working. Never put database passwords or secret/service_role keys into browser code.

Follow `supabase/SETUP.md`, run `supabase/schema.sql`, then verify its access rules with `supabase/verify-access.sql`. The account version provides email/password signup, login, password reset, private workspaces, owner-managed team invitations, account-scoped caches and revision-checked cloud saves. Each teammate gets private plans plus access to teams they join.

Existing browser plans are not deleted or automatically assigned to any account. Back up October, sign in using its original browser/address, and use the private import notice. Verify October from a second device before removing the legacy browser copy.

Run the local migration and mocked sync checks with `node tests/cloud-data.test.cjs`. Live authentication and database permissions still require verification against the configured Supabase project.

## Designed slide exports

Export plan uses the approved cream-and-pastel landscape playbook layout. Preview / Save as PDF opens a separate read-only preview with cover, monthly overview, production notes, content briefs, full scripts/captions, shot sequences, shot details, references, and adjustment comments. Only the selected client and month are exported. Each content card is arranged on one compact landscape slide with its script, shots, references and comments. Text size adapts within a readable range; continuation slides are added only when the measured content still overflows. Rich text is sanitized and emphasis/color are retained.

Use Print / Save as PDF in the preview. Print CSS sets a 16:9 page; disable browser headers/footers and enable background graphics. Download slides (.html) saves the same design for reopening or sharing. This replaces the previous HTML-based Word download. Reference images remain remote unless originally uploaded as embedded data, so network access may be required. Exports do not change planner state or cloud records.

The renderer is in `src/export.js`; `scripts/build.py` copies it to `dist/` and embeds it in the standalone app.

### Editing exported slides

Choose Edit slides in the export preview or downloaded HTML file. Select text, a card, an image or a cover illustration element. The inspector supports text and emphasis, font/size/alignment, fill/background/border, opacity, corner radius, size, movement, rotation and scale. Use Drag mode to reposition and the blue corner to resize. Add text, shapes or uploaded images, replace an image, select a container, duplicate, delete, bring forward, undo or redo.

Save editable slides downloads an HTML copy containing the current design and the editor itself. Reopening that file preserves the edited layout without running automatic fitting again. Print / Save as PDF keeps the edited appearance; the PDF is a finished print copy. Export edits never update the original planner or account records. Remote reference images still need a connection unless replaced with an uploaded image.

## Rescheduling content

Move content in the Monthly planner or Shoot day toolbar opens a checklist for the current client and month. Select some or all cards, choose a destination month, and move them without duplication. Existing publish dates shift to the new month by default while keeping the day; a shorter month uses its last day, and unscheduled content stays unscheduled. You can keep existing publish dates or set one publish date for the selected cards. Existing destination cards are retained. Scripts, shots, images and comments remain on their original card IDs.

The planner switches to the destination after a successful move. Undo move restores the previous month/dates while the current workspace and records still match. The operation uses the existing browser/account save path; cloud moves follow the normal revision-checked sync behavior. Individual editors also include a Planning month field. Shared shoot-day settings are separate from the cards and are not automatically moved.

Run `node tests/content-moves.test.cjs` for date edge cases and client/month scoping.

## Profile & settings

Profile is a full account page for every signed-in user. Personal details include display name, company, role, city/region, contact phone, website, bio and initials color. Account membership/verification dates come from the signed-in account. Preferences include a default landing page, standard/larger interface text, readable/ISO content dates and a reduced-motion setting. Workspace/team access, sync, logout and content backups remain available on this page.

Personal details/preferences are stored in the authenticated user’s `planner_profile` metadata through `auth.updateUser`, outside planner documents and exports. They do not determine authorization. No additional public profile table or database permissions are introduced. Contact phone is an optional profile field and is not a verified phone sign-in credential. Profile UI clears when the account changes, and late updates from another account are ignored.

Email changes follow the Auth service’s confirmation flow. Password changes verify the current password before updating it; password fields are cleared after the request and never enter planner state. Password-reset emails use the configured account redirect. These actions run only when the user submits the corresponding form.

Run `node tests/profile-preferences.test.cjs` for profile normalization and preference defaults. Browser checks use mocked Auth responses for saving, errors, account switching, and email/password actions; they do not modify real accounts or verify real email delivery.

## Shoot-day workflow (Dec 2026)

`src/workflow.js` adds the shoot-day tools from the business plan. It loads after `app.js`, shares its state and save path, and keeps the same data format, so backups and cloud saves are unchanged.

- **Shoot mode:** Shoot day → Start shoot mode opens a phone-sized checklist. Group shots by location, setup (location, time of day, lighting) or outfit; tap a shot to mark it captured, add a set note, hide captured shots, and see time left to the wrap time.
- **Client prep brief:** a printable one-page brief with date, call and wrap time, time blocks, outfits, props, people and lines to say. It opens in a new tab (or downloads if pop-ups are blocked).
- **Post-shoot handoff:** cards whose shots are all captured can be marked Shot (ready to edit), and the month exports as a CSV with dates, captions, hooks, statuses and set notes for scheduler bulk uploads. Cells starting with = + - @ are neutralised.
- **Repeat last month:** copies the brand's most recent earlier month into the current month with new ids, the same day of month, progress reset to Idea, shots unticked and comments left behind. Existing cards are kept.
- **Brand deals:** content briefs have an optional Brand partner and Deliverable due date; open deliverables show on the monthly planner and on the card.
- Workspaces are called **brands** in the interface (a creator has one brand; a freelancer has one per client). Stored field names such as `clientId` are unchanged.

Run `node tests/workflow.test.cjs` for these helpers.

## Client sign-off links (Dec 2026)

On the planner, **✓ Client sign-off** creates a link for the selected brand and month. The client opens `approve.html` on any phone, no account, and answers Approve / Change / Skip with a comment per idea. Answers appear as tags on cards, a note at the top of the editor, and a summary in the sign-off dialog; skipped ideas drop out of shoot mode. Needs `supabase/signoff.sql` (see `supabase/SETUP.md`). Only shown when accounts are configured.

## Needs you today and brand polish (Dec 2026)

The planner opens with a **Needs you today** strip across all brands: next shoot day, client change requests (mark them done from the card editor), brand-deal deliverables due within 7 days, and sign-off links with no answers after 2 days. Tiles jump to the right brand and month. Logic lives in `src/today.js` (tested by `tests/today.test.cjs`). The login screen and slide exports now use the Sympleshot colors and heading font.

## Landing page and domain (Dec 2026)

The site lives at https://sympleshot.com (custom domain via the root `CNAME`). The root `index.html` is the marketing landing page; its screenshots are in `assets/`. The app stays at `/src/` so existing sign-in emails, Supabase redirect URLs and sign-off links keep working. `/src/#signup` opens the app on the Sign up tab.

## Plans and billing (Stripe, test mode)

Profile → Plan & billing shows the account's plan and opens Stripe Checkout or the Stripe customer portal. The Stripe secret key lives only in Supabase Edge Function secrets. Server pieces: `supabase/billing.sql` (+ `verify-billing.sql`), `supabase/functions/billing` and `supabase/functions/stripe-webhook`. Setup steps: `supabase/STRIPE-SETUP.md`. Until billing.sql is run, the tab says paid plans aren't switched on yet. Plan limits are not enforced in the app yet.

## Clock in / clock out

`src/clock.js` adds a Clock in button next to the brand and month pickers. Pick Planning, Shooting or Editing; the timer keeps running across pages, reloads and devices (it is saved in the workspace as `state.time`). Clocking out records an entry for that brand and month. The time-log button shows totals by type, lets you delete entries and exports a CSV. Shoot mode has a one-tap "Clock in for this shoot".

## Live collaboration

Team workspaces update live. When a teammate saves, everyone else's planner refreshes within about a second,
with a short note such as "Sam moved “Owner story” to Ready". Edits merge per card and per field, so two
people working on different cards never conflict; if both change the same field, the latest save wins.
Avatars next to Create content show who's here, and a card shows "Name is editing" while someone has it open.

One-time setup: run `supabase/realtime.sql` in the Supabase SQL Editor. It only lets members of a workspace
join that workspace's private live channel. Without it the app still works and checks for updates every 30 seconds.

## Team roles and copying plans

Team owners invite people as an **Editor** (can change plans) or a **Viewer** (can only look), and can change
a role or remove someone in Manage team. Viewers see a "View only" tag; edits they try are undone with a note,
and the database refuses their saves and sign-off links. Existing members stay Editors.
One-time setup: run `supabase/roles.sql` in the Supabase SQL Editor (after `realtime.sql`).

In a team workspace, Manage team → **Bring in your existing plans** copies chosen brands from your private
plans (content, inspiration, shoot days). Private plans are not changed, and copying twice doesn't duplicate.

Clock card (Dec 2026): Clock in opens a card with the brand, date, time zone and a live analog clock, a large work timer, Start break / End break, and Clock out. Break time is tracked separately and excluded from worked minutes (CSV has a Break minutes column).
