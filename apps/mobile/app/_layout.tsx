import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { DESIGN_TOKENS } from "@wayfound/shared";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: DESIGN_TOKENS.canvas },
        }}
      />
    </>
  );
}
