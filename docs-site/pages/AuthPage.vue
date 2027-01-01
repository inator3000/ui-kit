<script setup lang="ts">
import Example from '../components/Example.vue'
import SignInExample from '../examples/SignInExample.vue'
import SignInSource from '../examples/SignInExample.vue?raw'
import SignUpExample from '../examples/SignUpExample.vue'
import SignUpSource from '../examples/SignUpExample.vue?raw'
import AuthBackdropExample from '../examples/AuthBackdropExample.vue'
import AuthBackdropSource from '../examples/AuthBackdropExample.vue?raw'
import AuthErrorsExample from '../examples/AuthErrorsExample.vue'
import AuthErrorsSource from '../examples/AuthErrorsExample.vue?raw'
import ArtSource from '../examples/DemoAuthArt.vue?raw'

// The application's art the examples share is shown under each one's
// source, so the Code tab stands on its own.
const withArt = (source: string) => `${source.trim()}\n\n<!-- DemoAuthArt.vue -->\n${ArtSource.trim()}`
</script>

<template>
  <h1>Auth</h1>
  <p class="lead">
    The public sign-in and create-account pages: the card in the middle of the application's backdrop,
    the forms, and what happens after a submit. <code>SignInPage</code> and <code>SignUpPage</code> take the
    auth store's <code>login</code> / <code>register</code> and do the rest (the error words, the safe
    <code>?next=</code>, the invite from the link, the created-but-not-signed-in toast); an application with
    its own flow puts a <code>SignInForm</code> or <code>SignUpForm</code> in an <code>AuthPageTemplate</code>
    and runs <code>useAuthPageController</code> itself. The art behind the card: <code>docs/branding.md</code>.
  </p>
  <pre class="ex__code"><code>import {
  SignInPage, SignUpPage, AuthPageTemplate, AuthBackdrop, SignInForm, SignUpForm, PasswordStrengthMeter,
  InatorLogo, BrandFooter,
  useAuthPageController, signInError, registrationError, safeNextPath, passwordStrength,
} from '@inator3000/ui-kit/v2'</code></pre>

  <h2>Parts</h2>
  <table>
    <thead><tr><th>Component</th><th>Props</th><th>Slots · events</th><th>Does</th></tr></thead>
    <tbody>
      <tr>
        <td><code>SignInPage</code></td>
        <td><code>logo-name</code>, <code>login</code>, <code>retry-session</code>, <code>session-error</code>, <code>has-credentials</code>, <code>home-path</code>, <code>register-path</code>, <code>autofocus</code>; <code>description</code>, <code>eyebrow</code>, <code>title</code> to the template</td>
        <td><code>#background</code>, <code>#footer</code></td>
        <td>The login page: the form, "Retry saved session" while the store's <code>sessionError</code> is set and a saved session exists, "no account? use an invite". A sign-in opens the safe <code>?next=</code> or <code>home-path</code>; a failure is the form's field or notice (<code>signInError</code>). The store's <code>sessionError</code> is the notice at first, except right after an <code>AppScaffold</code> sign-out. Not ported: <code>submit-label</code>, <code>error-options</code>, <code>#brand</code>.</td>
      </tr>
      <tr>
        <td><code>SignUpPage</code></td>
        <td><code>logo-name</code>, <code>register</code>, <code>session-error</code>, <code>home-path</code>, <code>login-path</code>, <code>invite-placeholder</code>, <code>invite-hint</code>, <code>autofocus</code>; the template's three</td>
        <td><code>#background</code>, <code>#footer</code></td>
        <td>The create-account page: the invite from <code>?invite=</code>, "already have one? sign in". A signed-in account opens <code>home-path</code>; one created without a session goes to <code>login-path</code> with a warning toast. Not ported: <code>created-message</code>, <code>show-invite</code>, <code>show-email</code>, <code>require-email</code>, <code>email-hint</code>, <code>min-password-length</code>, <code>submit-label</code>, <code>error-options</code>, <code>#brand</code>.</td>
      </tr>
      <tr>
        <td><code>SignInForm</code>, <code>SignUpForm</code></td>
        <td><code>loading</code>, <code>error</code>, <code>autofocus</code>; the sign-up form's <code>initial-invite</code>, <code>invite-placeholder</code>, <code>invite-hint</code></td>
        <td><code>submit({ username, password })</code> / <code>submit({ invite, username, email, password })</code></td>
        <td>Floating <code>Field</code>s with <code>TextInput</code>s (the root's look: the caption inside the 46px box, rising to its top edge on focus or with a value; the password's with its eye), the strength meter and the help lines (the invite's hint, the email's "Optional.") under their box, a failure not about a field as an error <code>InlineNotice</code>, the 40px primary <code>Button</code> as wide as the form: off until the form is complete (a password of 6 characters at the least), busy while <code>loading</code>. Enter submits. <code>error</code> is <code>signInError</code>'s / <code>registrationError</code>'s: a field code or the words.</td>
      </tr>
      <tr>
        <td><code>AuthPageTemplate</code></td>
        <td><code>logo-name</code>, <code>mode</code> login · register, <code>eyebrow</code>, <code>title</code>, <code>description</code> (the root's <code>tagline</code>)</td>
        <td><code>#background</code>, the default slot, <code>#footer</code></td>
        <td>The stage the viewport's height (<code>--ik-auth-min-height</code>), the card (a v2 <code>Card</code>, 340px, glass) centred above the <code>BrandFooter</code>: the logo, the eyebrow, the <code>&lt;h1&gt;</code> naming the card, the description; the footer's link underlined even at rest (unreleased, after 3.14.0). With the sign-in form the card is the root's 375px. Not ported: <code>backdrop</code>, <code>logo-size</code>, <code>logo-color</code>, <code>#brand</code>; <code>AuthLayout</code> and <code>AuthCard</code> (this is them).</td>
      </tr>
      <tr>
        <td><code>AuthBackdrop</code></td>
        <td><code>art</code> field · lines · trace</td>
        <td>the default slot: the application's art</td>
        <td>The frame behind the card: the brand glow, the art (a tilted faint field past the edges, or line art over the page), the vignette; <code>aria-hidden</code>, no pointer events, still with reduced motion. Not ported: <code>variant</code>, the kit's nine arts (deprecated since 1.14.0).</td>
      </tr>
      <tr>
        <td><code>PasswordStrengthMeter</code>, <code>passwordStrength</code>, <code>usePasswordStrength</code></td>
        <td><code>password</code>, <code>label</code> ("Password strength")</td>
        <td>—</td>
        <td>A 3px rail and the word ("too short" · okay · good · strong · great) in the step's tone; a <code>meter</code>. Under 6 characters it is "too short" whatever else the password has.</td>
      </tr>
      <tr>
        <td><code>InatorLogo</code>, <code>BrandFooter</code></td>
        <td><code>name</code>, <code>color</code>, <code>size</code>, <code>sup</code>, <code>sup-color</code>; the three name colours</td>
        <td>—</td>
        <td>The wordmark, and the version over "built by misaka, asuka &amp; rei" under a public page.</td>
      </tr>
      <tr>
        <td>the rest</td>
        <td colspan="3"><code>useAuthPageController</code>, <code>signInError</code>, <code>registrationError</code>, <code>retryAfterSeconds</code>, <code>safeNextPath</code>, <code>firstQueryValue</code>, the <code>SignInCredentials</code> / <code>SignUpDetails</code> types: moved under <code>src/v2</code> unchanged, the root re-exporting them.</td>
      </tr>
    </tbody>
  </table>

  <h2>Examples</h2>
  <Example title="SignInPage" description="The login page on a pretend store: sam / hunter22 signs in after a second (the button busy meanwhile), a wrong password lands under the password, the username “locked” gets the server's own words as a notice. Enter submits." :code="withArt(SignInSource)" width="full">
    <SignInExample />
  </Example>
  <Example title="SignUpPage with the strength meter" description="Create account stays off until the password has 6 characters; the meter under it climbs as it gets stronger. The username “taken” and the invite “USED” are refused on their fields." :code="withArt(SignUpSource)" width="full">
    <SignUpExample />
  </Example>
  <Example title="AuthBackdrop" description="The kit's frame around the application's art: a tilted faint field, or line art across the page." :code="withArt(AuthBackdropSource)" width="full">
    <AuthBackdropExample />
  </Example>
  <Example title="Error states" description="What SignInForm shows for each failure signInError maps: a refusal under its field, anything else as an error notice over the button." :code="AuthErrorsSource" width="full">
    <AuthErrorsExample />
  </Example>
</template>
