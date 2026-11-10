/** What SignInForm submits and SignInPage passes to `login`. */
export interface SignInCredentials {
  username: string
  password: string
}

/** What SignUpForm submits and SignUpPage passes to `register`. */
export interface SignUpDetails {
  invite: string
  username: string
  email: string
  password: string
}
