import { Redirect } from 'expo-router';

/**
 * An address the app does not know (an old link to the cart or a test checkout, a typo): straight to Home, where the
 * menu and booking are one tap away.
 */
export default function NotFound() {
  return <Redirect href="/" />;
}
