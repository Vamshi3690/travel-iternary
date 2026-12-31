import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { DESIGN_TOKENS, h3DiskPolygons, type NearbyResponseDTO } from "@wayfound/shared";
import { fetchNearby } from "@/lib/api";

const HYDERABAD = { lat: 17.385, lng: 78.4867 };

/** Web preview fallback used when pressing 'w' in Expo (native Google Maps runs on Android/iOS). */
export default function MapWebScreen() {
  const [nearby, setNearby] = useState<NearbyResponseDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const localHexes = useMemo(() => h3DiskPolygons(HYDERABAD.lat, HYDERABAD.lng, 2, 9), []);

  useEffect(() => {
    fetchNearby(HYDERABAD.lat, HYDERABAD.lng, 2)
      .then((res) => setNearby(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const polygons = nearby?.polygons ?? localHexes.polygons;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.banner}>
        <Text style={styles.eyebrow}>EXPO WEB PREVIEW</Text>
        <Text style={styles.title}>H3 Spatial Map</Text>
        <Text style={styles.sub}>
          Native Google Maps (react-native-maps) renders on Android/iOS in Expo Go or a dev build.
          Scan the QR code on your phone to view the interactive hex map.
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={DESIGN_TOKENS.placeAccent} />
      ) : (
        <View style={styles.statsCard}>
          <Text style={styles.statLine}>Center H3 Cell (Res 9): {nearby?.centerCell ?? localHexes.centerCell}</Text>
          <Text style={styles.statLine}>Active Hexagons: {polygons.length}</Text>
          {nearby && (
            <>
              <Text style={styles.statLine}>Places nearby: {nearby.places.length}</Text>
              <Text style={styles.statLine}>Food spots nearby: {nearby.food.length}</Text>
              <Text style={styles.statLine}>Stays nearby: {nearby.stays.length}</Text>
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DESIGN_TOKENS.canvas },
  content: { padding: 20, gap: 14 },
  banner: {
    padding: 18,
    borderRadius: 14,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    borderLeftWidth: 4,
    borderLeftColor: DESIGN_TOKENS.placeAccent,
    gap: 6,
  },
  eyebrow: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: DESIGN_TOKENS.placeAccent },
  title: { fontSize: 22, fontWeight: "800", color: DESIGN_TOKENS.ink },
  sub: { fontSize: 13, color: DESIGN_TOKENS.muted, lineHeight: 19 },
  statsCard: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    gap: 6,
  },
  statLine: { fontSize: 13, fontWeight: "600", color: DESIGN_TOKENS.ink },
});
