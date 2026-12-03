# Sign-in with Google and other services

The log in and sign up screens can show "Continue with Google" style
buttons above the email form. The code is in place for Google, Apple,
Facebook and Discord. Each one stays hidden until it is switched on, so
nothing changes on the site until the steps below are done.

## Cost

| Service  | Cost                                                  |
| -------- | ----------------------------------------------------- |
| Google   | Free                                                  |
| Discord  | Free                                                  |
| Facebook | Free, but asks for business details before going live |
| Apple    | Needs an Apple Developer membership, about $99 a year |

Supabase does not charge for these on the free plan. Start with Google.
Leave Apple until the mobile app, where Apple requires it anyway.

## Switching on Google

Menu names in these dashboards move around. The values matter, not the
exact path.

1. **Google Cloud Console** (console.cloud.google.com): create a project
   named RC Fleets.
2. **Consent screen** (Google Auth Platform > Branding): app name
   RC Fleets, your support email, audience External. Add the home page
   `https://www.rcfleets.com`, the privacy page
   `https://www.rcfleets.com/privacy` and the terms page
   `https://www.rcfleets.com/terms`. Scopes: leave the defaults (email,
   profile, openid). Nothing else is needed.
3. **Create the client** (Clients > Create client > Web application):
   - Authorised JavaScript origins: `https://www.rcfleets.com`
   - Authorised redirect URI:
     `https://cujmbhwxmcvjjvdhgwld.supabase.co/auth/v1/callback`

   Google shows a Client ID and a Client secret.

4. **Supabase** (Authentication > Sign In / Providers > Google): switch it
   on and paste the Client ID and Client secret there. The secret goes in
   Supabase only. Never put it in Vercel, in this repository or in a chat.
5. **Publish the Google app** (Audience > Publish app). While it is in
   "Testing", only people added as test users can sign in.
6. **Vercel**: add an environment variable `NEXT_PUBLIC_SOCIAL_LOGINS` with
   the value `google`, then redeploy. This one is not a secret. It only
   says which buttons to show.

To add another service later, set it up under the same Supabase screen and
add its name to the list: `google,discord`.

## Things to know

- **Google's screen names the Supabase address.** People see "continue to
  cujmbhwxmcvjjvdhgwld.supabase.co", not rcfleets.com. Changing that needs
  Supabase's custom domain add-on, which is paid. It is cosmetic.
- **One account per email address.** Someone who signed up with an email
  and password, then presses Continue with Google using the same address,
  lands in the same account with the same garage. Supabase does this
  matching.
- **That matching trusts the email address.** With "Confirm email" switched
  off, nobody has proved they own the address they signed up with. Someone
  could sign up with another person's address and a password, wait for that
  person to arrive through Google, and then share the account. For a hobby
  log during a beta the risk is small. Switch "Confirm email" back on
  before storing anything more sensitive.
- **Prefer services that verify email addresses.** Google does. Check a
  service's behaviour before switching it on.
- **No password for these accounts.** Someone who joined through Google can
  still use "Forgot your password?" to set one.
- **Guest garages still move over.** The offer to move a guest garage into
  the account appears after any kind of sign-in.

## How it works

- `packages/core/src/social-login.ts` lists the services.
- `apps/web/src/lib/social-login.ts` reads which ones are switched on.
- `apps/web/src/components/social-logins.tsx` draws the buttons.
- The service sends people back to `/signed-in`, which waits for the
  session and moves on to the garage, or explains that sign-in was
  cancelled. That address is covered by the redirect addresses already set
  in Supabase.

## What has and has not been tested

Tested in a browser against a local stand-in for Supabase: the buttons,
a successful sign-in, a cancelled one, and the guest garage offer, at phone
and desktop sizes in light and dark, with an accessibility scan.

Not tested: a real sign-in with Google or any other service. That can only
be checked on the live site after the steps above.
