<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep the imported TanStack Start file routes and Query loaders; this preserves the source navigation and data flow.
- Preserve the user-connected Supabase project and generated browser client/types; this keeps existing records and accounts attached.
- Keep privileged Supabase access server-only and validate authenticated roles before administrative operations; this preserves access boundaries.
- Preserve the source payment simulation and notification logging as explicitly test-only; real payment processing and mail delivery are not implemented by the source.
- Member pages use the root `SiteLayout`; everything under `/admin` renders `AdminShell` (own nav, `.admin-theme` tokens in `src/styles.css`) with `/admin/login` outside and all other admin pages under the `admin/_guard` role gate; this keeps the two audiences fully separate.
- Admin accounts are not members: `useSession().member` is null for them, member login rejects them, and `payAndBook` refuses them server-side; one browser session must never act in both roles.
- Session idle timeout and "today" come from `src/lib/rules.ts` (`isSessionExpired`, `todayJst`); the timer is refreshed on router `onResolved`, and dates use JST so server and browser agree.
- Duplicate bookings are refused in `payAndBook` using `bookedLessonIds` from `src/lib/rules.ts`; member screens read the same list through `useBookedLessons`; this keeps the server the authority and the UI only a hint.
- `AuthWatcher` skips its idle sign-out on `/reset-password`; a recovery link opens a session with no activity timestamp and must survive until the new password is saved.
- Password recovery awaits the existing SDK client's initialization and session result in `checkPasswordRecovery`; never exchange the same link twice or infer expiry from a missing session.
- Record who cancelled in `reservations.cancelled_by` (`member` / `admin` / `lesson`) on every cancel path; status labels derive from it via `reservationStatus`.
- Booking totals come from `rentalFee`/`bookingAmount` in `src/lib/rules.ts` and are recomputed in `payAndBook`; the server must never trust an amount from the browser.
- List filters and pages live in URL search params and use `paginate`, `reservationStatusKey` and `splitAdminLessons` from `src/lib/rules.ts` with the shared `ListControls` components; this keeps member and admin lists consistent.
- Coach filters on both lesson lists use `FilterChips`; keep their URL state unchanged so returning from details preserves the selection.
- Admin navigation stacks below the brand until the large breakpoint; tablet widths also need enough room to avoid brand/menu overlap.
- Member header sign-out uses `signOutAll` before navigating to member login; this clears protected query state consistently with admin sign-out.
- Lesson date controls share the period selector row, wrapping as one unit before coach filters on narrow screens; this keeps previous/date/next together.
- Vacancy-watch signup is `watchVacancy` in `src/lib/member.functions.ts` behind `requireSupabaseAuth`; email comes from the verified token and the name from the caller's own profile, never from request input; this stops anyone writing another person's watch-list row.
- Vacancy watches are keyed by the verified account email: `listMyWatches`/`unwatchVacancy` in `src/lib/member.functions.ts` read it from the token, screens share them through `useWatches`, the stop action lives only on My Page, and `payAndBook` deletes the booker's own watch; this keeps one owner-checked path for watch state.
- `public.has_role` only answers for `auth.uid()` and is not executable by anon; call it with the signed-in user's client and their own ID, and read `user_roles` through the server-only admin client when checking someone else; this keeps staff roles private.
- Password rules and their messages come from `isValidPassword` / `PASSWORD_*` in `src/lib/rules.ts`, shared by signup, reset-password and the My Page password change; this keeps every password form on one rule.
- My Page password changes use `changePassword` to reauthenticate the current account and verify its ID before updating; recovery links remain separate because they cannot require the forgotten password.
- Signup and My Page use `PasswordInput` for independent, initially masked visibility toggles; password changes require a matching confirmation before reauthentication to prevent typing mistakes.
- Dropdowns use `SelectInput` from `SiteLayout`; its chevron occupies the same right-hand slot as `PasswordInput`'s toggle so field icons line up.
- Notification-log search goes through `notificationSearch` in `src/lib/rules.ts` (email substring + UUID prefix range) as two separate filtered queries in `adminNotifications`; never build a PostgREST `or` string from user input.
- Dashboard occupancy comes from `bookingTotals` in `src/lib/rules.ts` over the same `published` set as the list below it; this keeps the summary and the rows in agreement.
