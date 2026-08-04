import { query } from "./_generated/server";

/**
 * Placeholder backend function.
 *
 * PaisaTrack itself is 100% client-side — all data lives in the browser
 * (localStorage) and syncs to JSONBin. This stub exists only so the hosting
 * platform's publish pipeline has a valid Convex backend to deploy; it is
 * never called by the app and contains no user data.
 */
export const ping = query({
  args: {},
  handler: async () => {
    return { ok: true, app: "paisatrack" };
  },
});
