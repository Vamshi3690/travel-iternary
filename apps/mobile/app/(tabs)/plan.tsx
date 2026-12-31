import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DESIGN_TOKENS, type SharedItinerary } from "@wayfound/shared";
import { fetchItineraries } from "@/lib/api";

export default function PlanScreen() {
  const [itineraries, setItineraries] = useState<SharedItinerary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchItineraries();
      setItineraries(res.itineraries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach backend API.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Your Itineraries</Text>
        <Pressable style={styles.refreshBtn} onPress={() => void load()}>
          <Text style={styles.refreshText}>↻ Refresh</Text>
        </Pressable>
      </View>

      {loading && <ActivityIndicator size="large" color={DESIGN_TOKENS.placeAccent} />}

      {error && (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Could not sync trips</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {!loading &&
        itineraries.map((trip) => (
          <View key={trip.id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.badge}>
                {trip.source === "saved" ? "SAVED IN NEON" : "H3 SMART PLAN"}
              </Text>
              <Text style={styles.meta}>
                {trip.dayCount}d · {trip.stops.length} stops
              </Text>
            </View>
            <Text style={styles.cardTitle}>{trip.title}</Text>
            <Text style={styles.cardSub}>
              {trip.city} · Starts {trip.startDate}
            </Text>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DESIGN_TOKENS.canvas },
  content: { padding: 18, gap: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heading: { fontSize: 22, fontWeight: "800", color: DESIGN_TOKENS.ink },
  refreshBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    backgroundColor: DESIGN_TOKENS.surface,
  },
  refreshText: { fontSize: 12, fontWeight: "600", color: DESIGN_TOKENS.ink },
  errorCard: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    gap: 4,
  },
  errorTitle: { fontWeight: "700", color: "#991B1B" },
  errorText: { fontSize: 12, color: "#7F1D1D" },
  card: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    borderLeftWidth: 4,
    borderLeftColor: DESIGN_TOKENS.placeAccent,
    gap: 5,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badge: { fontSize: 10, fontWeight: "700", color: DESIGN_TOKENS.placeAccent, letterSpacing: 0.6 },
  meta: { fontSize: 11, color: DESIGN_TOKENS.muted, fontWeight: "600" },
  cardTitle: { fontSize: 17, fontWeight: "700", color: DESIGN_TOKENS.ink },
  cardSub: { fontSize: 12, color: DESIGN_TOKENS.muted },
});
