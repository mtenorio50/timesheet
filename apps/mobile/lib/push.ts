import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { API_URL } from "./api";
import { authHeaders } from "./auth-client";

/**
 * Ask for permission and register this device's Expo push token with the API.
 * No-op on simulators/denied permission — returns the token or null. Remote
 * push requires a dev/EAS build (not Expo Go).
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) return null;

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== "granted") return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );

  await fetch(`${API_URL}/api/push/register`, {
    method: "POST",
    headers: { ...authHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ token }),
  }).catch(() => {
    // Registration is best-effort; the app still works without reminders.
  });
  return token;
}

/** Remove this device's token (call on sign-out). */
export async function unregisterPushToken(token: string): Promise<void> {
  await fetch(`${API_URL}/api/push/register`, {
    method: "DELETE",
    headers: { ...authHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ token }),
  }).catch(() => {
    // Best-effort.
  });
}
