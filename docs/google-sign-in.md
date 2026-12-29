# Sign in: the pages, and Continue with Google

Since 2026-12-29. The rules of the server are in `pos-backend/docs/google-sign-in.md`.

## What a person sees

| Page                   | What it does                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------- |
| Welcome, new phone     | "Welcome to POS". Google, **Sign up with email**, and a small link to sign in         |
| Welcome, used before   | "Welcome back". Google, **Sign in with email**, and a small link to create an account |
| Sign in                | Email, password, forgot password, Google                                              |
| Create account         | Name, email, password twice, the two documents. Then the email code, then **Sign in** |
| Check your email       | The 6-digit code. New code, or a different email                                      |
| Google: Almost there   | Google knows the person, POS does not: accept the documents, account created          |
| Google: Connect        | The email has a POS password: it is asked for **once**, afterwards both ways work     |
| Forgot, sent, new, old | The link says the same for every email, so nobody can find out who has an account     |
| Hello                  | A short "Welcome back, Maya" above the app while Today loads. A tap skips it          |

Buttons stay orange. A tap with something missing says what is missing, shakes the card, and sends
nothing. A wrong password clears only the password; without internet everything typed stays.

"Used before" is one yes or no on the phone (`src/services/signedInBefore.ts`). No name, no email.
It is forgotten when an account is deleted on this phone.

## Switches

| Where  | Setting                               | Default | Without it                                     |
| ------ | ------------------------------------- | ------- | ---------------------------------------------- |
| App    | `EXPO_PUBLIC_GOOGLE_SIGN_IN_ENABLED`  | off     | No Google button anywhere                      |
| App    | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`    | empty   | No button, and no way back from Google         |
| App    | `EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID` | empty   | No button                                      |
| Server | `GOOGLE_SIGN_IN_ENABLED`              | off     | "Google can't be used right now"               |
| Server | `GOOGLE_CLIENT_IDS`                   | empty   | The server refuses to start with the switch on |

The iPhone client ID becomes an address inside the app (`app.config.js`), so a **new build** is
needed after setting it. Client IDs are public. A Google client secret is never needed: don't
create, paste or store one.

**App Store:** Apple asks for its own sign-in (or an equal one) next to Google. Keep the switch off
there until Sign in with Apple is built.

## Set up in Google Cloud, once

1. Make a project, then fill in the consent screen: app name, support email. Scopes: none to add.
2. Create an OAuth client of type **iOS** with the bundle ID `com.personaloperatingsystem.mobile`.
   This is `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.
3. Create an OAuth client of type **Web application**, without any addresses.
   This is `EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID`.
4. On the server: `GOOGLE_CLIENT_IDS=<iPhone ID>,<web ID>` and `GOOGLE_SIGN_IN_ENABLED=true`.
5. Make a new development build and install it. Expo Go can't open Google.
6. While the consent screen is in "Testing", only the test users listed there can sign in.

## In the code

- `integration/google/googleAccount.ts`: the only file that knows Google's library. It is loaded on
  the first tap, so an app built before the library was added keeps working.
- `integration/google/googleWorkflow.ts`: keeps Google's proof between the pages, in memory only.
  Never in a route, a query, storage or a log. Old after ten minutes; the page then asks again.
- `integration/google/useGoogle.ts`: what a page needs. One tap at a time.
- Right after the proof arrived, Google's library is signed out. POS has its own session, and the
  next tap always shows the account chooser.
- Deleting an account: somebody without a POS password confirms with Google. Only after the server
  deleted the account does the app tell Google to disconnect.
- The first name in the hello comes from Google (new account) or from the session.

## Before launch

- [ ] Replace the plain letter in `components/GoogleAction.tsx` with Google's official mark
      (download it from Google's branding page; don't draw it).
- [ ] Publish the consent screen (out of "Testing").
- [ ] Sign in with Apple, then turn the switch on in the App Store build.
- [ ] Android: its own client ID, its own test. The button is iPhone only for now.

## Try it by hand

1. New phone: Welcome says "Welcome to POS". After signing out it says "Welcome back".
2. Google with a new email, with an email that has a POS password (wrong once, then right), and
   again afterwards: in with one tap.
3. Close Google's window: "Google was closed. Nothing changed."
4. Flight mode on Sign in: everything typed stays. Try again works.
5. Delete the Google account in POS: Google asks who you are, then everything is gone.
6. Reduce Motion, VoiceOver, the largest text size, light and dark.
