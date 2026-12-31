import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { DESIGN_TOKENS, type NearbyResponseDTO } from "@wayfound/shared";
import { fetchNearby } from "@/lib/api";

export default function FoodScreen() {
  const [spots, setSpots] = useState<NearbyResponseDTO["food"]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchNearby(17.385, 78.4867, 2)
      .then((res) => setSpots(res.food))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load food spots"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Nearby Food &amp; Cafés</Text>
      {loading && <ActivityIndicator size="large" color={DESIGN_TOKENS.foodAccent} />}
      {error && <Text style={styles.err}>{error}</Text>}
      {!loading &&
        spots.map((spot) => (
          <View key={spot.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.name}>{spot.name}</Text>
              <Text style={styles.price}>₹{spot.averageCostForOne}</Text>
            </View>
            <Text style={styles.sub}>
              {spot.neighborhood} · {spot.distanceKm} km away
            </Text>
            <View style={styles.meals}>
              {spot.mealSlots.slice(0, 3).map((slot) => (
                <Text key={slot} style={styles.pill}>
                  {slot}
                </Text>
              ))}
            </View>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DESIGN_TOKENS.canvas },
  content: { padding: 18, gap: 12 },
  heading: { fontSize: 22, fontWeight: "800", color: DESIGN_TOKENS.ink },
  err: { color: "#991B1B", fontSize: 13 },
  card: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    borderLeftWidth: 4,
    borderLeftColor: DESIGN_TOKENS.foodAccent,
    gap: 5,
  },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: "700", color: DESIGN_TOKENS.ink },
  price: { fontSize: 14, fontWeight: "700", color: DESIGN_TOKENS.foodAccent },
  sub: { fontSize: 12, color: DESIGN_TOKENS.muted },
  meals: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  pill: {
    fontSize: 10,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(245, 158, 11, 0.14)",
    color: "#B45309",
    overflow: "hidden",
  },
});
