import { useApp } from "@/lib/store";

/**
 * Current signed-in user + auth actions, backed by the local store
 * (localStorage database + optional JSONBin cloud sync). No backend needed.
 *
 * const { isLoading, isAuthenticated, user, signIn, signOut } = useAuth();
 * signIn(username, password) — username/password only, no email.
 */
export function useAuth() {
  const app = useApp();

  return {
    isLoading: app.isLoading,
    isAuthenticated: app.isAuthenticated,
    user: app.currentUser,
    signIn: app.signIn,
    signOut: app.signOut,
  };
}
