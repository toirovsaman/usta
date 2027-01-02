# USTA — Supabase Auth configuration

The frontend now sends signup and Google OAuth callbacks to:

`https://toirovsaman.github.io/usta/`

The Supabase project URL is:
`https://kjlagcvwyukjbnldikiu.supabase.co`

## 1. Stop localhost redirects

In Supabase Dashboard → Authentication → URL Configuration:

- Set **Site URL** to `https://toirovsaman.github.io/usta/`.
- Add this exact URL under **Redirect URLs**: `https://toirovsaman.github.io/usta/`.
- Also allow `https://toirovsaman.github.io/usta/**` if the dashboard supports wildcard paths.
- Remove `http://localhost:3000` from production redirect allowlist if it is not needed for development.

If the Site URL is still localhost, Supabase may fall back to it when the requested redirect URL is not allowlisted.

## 2. Blue confirmation button and USTA mark

Copy the contents of `supabase/templates/confirmation.html` into Supabase Dashboard → Authentication → Email Templates → Confirm signup.

- Subject: `Подтвердите Email для USTA`
- The template uses Supabase's `{{ .ConfirmationURL }}` and styles a wide blue button with white text and a round USTA mark.
- The button link must remain `{{ .ConfirmationURL }}`; do not replace it with a hard-coded URL.

The repository cannot change the hosted project's email template through the available database connection. This dashboard step is required for the actual outgoing email to use the new design.

## 3. Enable Google sign-in

1. Open Google Cloud Console: https://console.cloud.google.com/
2. Create/select a project and configure the OAuth consent screen (External for public users).
3. Create Credentials → OAuth client ID → Web application.
4. Add this **Authorized redirect URI** in Google Cloud:
   `https://kjlagcvwyukjbnldikiu.supabase.co/auth/v1/callback`
5. In Supabase Dashboard → Authentication → Sign In / Providers → Google, enable Google and enter the Google Client ID and Client Secret.
6. Save. Never place the Google Client Secret in `config.js`, GitHub, or browser JavaScript.
7. Test the Google button on the production USTA URL.

The frontend already calls `signInWithOAuth({ provider: 'google' })`. Google sign-in will remain unavailable until the provider credentials are saved in Supabase.

## 4. Confirmation flow expected result

- Signup sends a confirmation email with the production USTA redirect.
- Clicking the confirmation button returns to the GitHub Pages app.
- Supabase exchanges the confirmation token and persists the session in the browser.
- The app loads the authenticated profile; no second password entry should be needed.

If confirmation still redirects to localhost after applying the URL configuration, inspect the actual link's `redirect_to` parameter and the Supabase Auth logs.
