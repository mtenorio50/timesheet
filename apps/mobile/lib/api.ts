/**
 * Base URL of the timesheet API (the Next.js web app).
 * iOS simulator reaches the host machine on localhost; Android emulator
 * uses 10.0.2.2; a physical device needs the machine's LAN address —
 * set EXPO_PUBLIC_API_URL accordingly.
 */
import { Platform } from "react-native";

const defaultDevApiUrl =
  Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? defaultDevApiUrl;
