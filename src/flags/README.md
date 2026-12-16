# Feature flags

Feature flags come from LaunchDarkly (project `aave-v-3-interface`). The setup mirrors interface-v4
(`apps/web-pro/src/flags`), so a flag works the same way in both apps.

Flags resolve in the browser: every flag starts at its default and updates once LaunchDarkly
answers, within 5 seconds. Pages stay static. A route that must not be reachable while its flag is
off also gets a server-side gate (see below).

## Adding a flag

1. Create the flag in LaunchDarkly and turn on **SDKs using Client-side ID** in its settings, or
   the browser SDK never sees it.
2. Add one entry to `FLAGS` in `definitions.ts`:

   ```ts
   myNewFlag: { key: 'my-new-flag', default: false, description: 'What it does' },
   ```

3. Read it:

   ```ts
   const { myNewFlag } = useFeatureFlags();
   ```

The type, default, LaunchDarkly key mapping, and Flags Explorer entry all come from that entry.
A flag's type is inferred from its `default`. A LaunchDarkly value of the wrong type is ignored
and the default is used instead.

To show a component only while a boolean flag is on, wrap it. Its children don't mount while the
flag is off, so their hooks and requests don't run:

```tsx
<FlagGate flag="v4Migration">
  <V4MigrationDashboardBanner />
</FlagGate>
```

Use `useFlagsReady()` when showing the default for a moment would be wrong, e.g. a flag that
defaults to on and hides something once LaunchDarkly turns it off.

## Gating a route

Hiding a link doesn't stop anyone typing the URL. Gate the page on the server:

```ts
import { flagGate } from 'src/flags/server-flags';

export const getServerSideProps = flagGate('v4Migration');
```

The page 404s unless the flag is on. If LaunchDarkly is unreachable or `LAUNCHDARKLY_SDK_KEY` is
unset, the flag's default is used, so a feature that defaults to off stays hidden. Server flags are
evaluated for an anonymous context: wallet targeting only applies in the browser.

A static export (`build:static`, the IPFS build) can't run `getServerSideProps`, so there
`flagGate` returns `undefined` and the page is built ungated. Its `<FlagGate>`-wrapped entry points
are still hidden.

## Env

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_LAUNCHDARKLY_CLIENT_SIDE_ID` | client | Browser SDK. Public by design. Unset means defaults only. |
| `LAUNCHDARKLY_SDK_KEY` | server | Route gates. Secret. |
| `FLAGS_SECRET` | server | Vercel Flags Explorer. Provisioned by Vercel. |

LaunchDarkly environments map to Vercel ones: Production → Production, Staging → Preview,
Local → `.env.local`.

## Vercel Flags Explorer

The Vercel Toolbar can override flags on any deployment:

- `pages/api/flags.ts` serves the definitions at `/.well-known/vercel/flags` (rewrite in
  `next.config.js`).
- `middleware.ts` decrypts the toolbar's `vercel-flag-overrides` cookie into a plain
  `flag-overrides` cookie.
- `FlagOverrideReader` applies it in the browser, and `flagGate` applies it on the server.

Resolution order: **overrides > LaunchDarkly > defaults**.

## Files

```
src/flags/
├── definitions.ts            # FLAGS, the single source of truth, and derived types/helpers
├── FeatureFlagsProvider.tsx  # Provider-agnostic React context
├── LDFeatureFlagsProvider.tsx# LaunchDarkly browser SDK → context (identifies by wallet address)
├── FlagOverrideReader.tsx    # Applies Flags Explorer overrides
├── ld-server.ts              # LaunchDarkly server SDK client (server only)
├── server-flags.ts           # getServerFlags, flagGate (server only)
└── cookies.ts                # Override cookie names
src/hooks/useFeatureFlags.ts  # useFeatureFlags(), useFlagsReady()
```
