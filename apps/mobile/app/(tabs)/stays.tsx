import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DESIGN_TOKENS, type SharedStayDTO, type StayTierKey } from "@wayfound/shared";
import { fetchStays } from "@/lib/api";

const TIERS: Array<{ key: "" | StayTierKey; label: string }> = [
  { key: "", label: "All" },
  { key: "hostel_budget", label: "Budget" },
  { key: "boutique_mid", label: "Boutique" },
  { key: "heritage_luxury", label: "Luxury" },
];

export default function StaysScreen() {
  const [tier, setTier] = useState<"" | StayTierKey>("");
  const [stays, setStays] = useState<SharedStayDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchStays({ tier: tier || undefined })
      .then((res) => setStays(res.stays))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load stays"))
      .finally(() => setLoading(false));
  }, [tier]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Stay-as-Anchor Hotels</Text>

      <View style={styles.pills}>
        {TIERS.map((item) => (
          <Pressable
            key={item.label}
            style={[styles.pill, tier === item.key && styles.pillActive]}
            onPress={() => setTier(item.key)}
          >
            <Text style={[styles.pillText, tier === item.key && styles.pillTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading && <ActivityIndicator size="large" color={DESIGN_TOKENS.stayAccent} />}
      {error && <Text style={styles.err}>{error}</Text>}

      {!loading &&
        stays.map((stay) => (
          <View key={stay.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.name}>{stay.name}</Text>
              <Text style={styles.price}>₹{stay.nightlyRateInr.toLocaleString("en-IN")}/nt</Text>
            </View>
            <Text style={styles.sub}>
              {stay.neighborhood} · ★ {stay.rating.toFixed(1)} · 🚇 {stay.metroWalkMinutes}m walk
            </Text>
            <Text style={styles.highlight}>{stay.highlight}</Text>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DESIGN_TOKENS.canvas },
  content: { padding: 18, gap: 12 },
  heading: { fontSize: 22, fontWeight: "800", color: DESIGN_TOKENS.ink },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
  },
  pillActive: { backgroundColor: DESIGN_TOKENS.stayAccent, borderColor: DESIGN_TOKENS.stayAccent },
  pillText: { fontSize: 12, fontWeight: "600", color: DESIGN_TOKENS.muted },
  pillTextActive: { color: "#FFFFFF" },
  err: { color: "#991B1B", fontSize: 13 },
  card: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    borderLeftWidth: 4,
    borderLeftColor: DESIGN_TOKENS.stayAccent,
    gap: 4,
  },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: "700", color: DESIGN_TOKENS.ink },
  price: { fontSize: 13, fontWeight: "700", color: DESIGN_TOKENS.stayAccent },
  sub: { fontSize: 12, color: DESIGN_TOKENS.muted },
  highlight: { fontSize: 12, color: DESIGN_TOKENS.ink, opacity: 0.82 },
});
