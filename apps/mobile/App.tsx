import { useState } from "react";
import {
  ActivityIndicator,
  Button,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import type { PayPeriodDay } from "@timesheet/core";
import { authClient } from "./lib/auth-client";
import { FortnightScreen } from "./screens/FortnightScreen";
import { DayEntryScreen } from "./screens/DayEntryScreen";

export default function App() {
  const { data: session, isPending: sessionLoading } = authClient.useSession();

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="auto" />
      {sessionLoading ? (
        <ActivityIndicator />
      ) : session ? (
        <WorkerHome />
      ) : (
        <SignInScreen />
      )}
    </SafeAreaView>
  );
}

/** Two-screen worker flow: the fortnight list, and one day's editor. */
function WorkerHome() {
  const [openDay, setOpenDay] = useState<PayPeriodDay | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  if (openDay) {
    return (
      <DayEntryScreen
        day={openDay}
        onBack={() => setOpenDay(null)}
        onChanged={() => setReloadKey((key) => key + 1)}
      />
    );
  }
  return (
    <FortnightScreen
      reloadKey={reloadKey}
      onOpenDay={setOpenDay}
      onSignOut={() => authClient.signOut()}
    />
  );
}

function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signInError, setSignInError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSignIn() {
    setSignInError(null);
    setSubmitting(true);
    try {
      const { error } = await authClient.signIn.email({ email, password });
      if (error) {
        setSignInError(
          error.message ?? "Sign-in failed. Check your email and password.",
        );
      }
    } catch {
      setSignInError(
        "Could not reach the timesheet server. Check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.form}>
      <Text style={styles.title}>Royal Glass Timesheet</Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        secureTextEntry
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
      />
      {signInError && <Text style={styles.error}>{signInError}</Text>}
      <Button
        title={submitting ? "Signing in…" : "Sign in"}
        onPress={handleSignIn}
        disabled={submitting || !email || !password}
      />
      <Text style={styles.hint}>Accounts are created by your admin.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f6f7f9",
    justifyContent: "center",
  },
  form: {
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "600",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d0d4d9",
    borderRadius: 6,
    padding: 12,
  },
  error: {
    color: "#b3261e",
  },
  hint: {
    color: "#5f6368",
    fontSize: 13,
  },
});
