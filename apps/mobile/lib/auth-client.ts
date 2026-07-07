import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "./api";

export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: "timesheet",
      storagePrefix: "timesheet",
      storage: SecureStore,
    }),
  ],
});

/** Session cookie header for authenticated calls to the timesheet API. */
export function authHeaders(): Record<string, string> {
  return { Cookie: authClient.getCookie() };
}
