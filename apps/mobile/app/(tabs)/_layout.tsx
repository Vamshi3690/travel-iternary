import { Tabs } from "expo-router";
import { Text } from "react-native";
import { DESIGN_TOKENS } from "@wayfound/shared";

function TabEmoji({ symbol }: { symbol: string }) {
  return <Text style={{ fontSize: 18 }}>{symbol}</Text>;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: DESIGN_TOKENS.canvas },
        headerTitleStyle: { color: DESIGN_TOKENS.ink, fontWeight: "700" },
        tabBarActiveTintColor: DESIGN_TOKENS.placeAccent,
        tabBarInactiveTintColor: DESIGN_TOKENS.muted,
        tabBarStyle: {
          backgroundColor: DESIGN_TOKENS.surface,
          borderTopColor: DESIGN_TOKENS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: () => <TabEmoji symbol="🏠" /> }}
      />
      <Tabs.Screen
        name="plan"
        options={{ title: "Plan", tabBarIcon: () => <TabEmoji symbol="📅" /> }}
      />
      <Tabs.Screen
        name="food"
        options={{ title: "Food", tabBarIcon: () => <TabEmoji symbol="🍜" /> }}
      />
      <Tabs.Screen
        name="stays"
        options={{ title: "Stays", tabBarIcon: () => <TabEmoji symbol="🛏️" /> }}
      />
      <Tabs.Screen
        name="map"
        options={{ title: "Map", tabBarIcon: () => <TabEmoji symbol="🗺️" /> }}
      />
    </Tabs>
  );
}
