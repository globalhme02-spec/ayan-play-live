export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

/** True when the current URL carries a login_error reason from a failed sign-in. */
export const loginError = () => {
  return new URLSearchParams(window.location.search).get("login_error");
};

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  access_denied: "Sign-in was cancelled.",
  provider_disabled: "This sign-in method is not available on this site.",
  server_error: "Sign-in failed. Please try again.",
  open_in_new_tab: "Sign-in could not start here. Open this page in a new tab and sign in there.",
};

/** Human-readable message for a failed sign-in, or null when there was none. */
export const loginErrorMessage = () => {
  const reason = loginError();
  return reason
    ? LOGIN_ERROR_MESSAGES[Object.hasOwn(LOGIN_ERROR_MESSAGES, reason) ? reason : "server_error"]
    : null;
};

/**
 * Navigate to the app's own sign-in page. Better Auth handles sign-up and
 * sign-in there (email + password + username); no external portal is used.
 * The optional provider argument is accepted for call-site compatibility
 * and ignored.
 */
export const startLogin = (_provider?: string) => {
  const next = window.location.pathname + window.location.search;
  window.location.href = `/login?next=${encodeURIComponent(next)}`;
};
