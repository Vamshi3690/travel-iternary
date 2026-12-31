import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Polygon } from "react-native-maps";
import { DESIGN_TOKENS, h3DiskPolygons, type NearbyResponseDTO } from "@wayfound/shared";
import { fetchNearby } from "@/lib/api";

const HYDERABAD = { lat: 17.385, lng: 78.4867 };

export default function MapScreen() {
  const [nearby, setNearby] = useState<NearbyResponseDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const localHexes = useMemo(() => h3DiskPolygons(HYDERABAD.lat, HYDERABAD.lng, 2, 9), []);

  useEffect(() => {
    fetchNearby(HYDERABAD.lat, HYDERABAD.lng, 2)
      .then((res) => setNearby(res))
      .catch(() => {
        // Map still renders local H3 hexagons even before API server is reachable.
      })
      .finally(() => setLoading(false));
  }, []);

  const polygons = nearby?.polygons ?? localHexes.polygons;

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={{
          latitude: HYDERABAD.lat,
          longitude: HYDERABAD.lng,
          latitudeDelta: 0.09,
          longitudeDelta: 0.09,
        }}
      >
        {polygons.map((hex) => (
          <Polygon
            key={hex.cell}
            coordinates={hex.boundary.map((pt) => ({ latitude: pt.lat, longitude: pt.lng }))}
            fillColor={
              hex.cell === (nearby?.centerCell ?? localHexes.centerCell)
                ? "rgba(255, 90, 95, 0.25)"
                : "rgba(59, 130, 246, 0.12)"
            }
            strokeColor={DESIGN_TOKENS.placeAccent}
            strokeWidth={1.5}
          />
        ))}

        {nearby?.places.map((p) => (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            title={p.name}
            description={`Place · ${p.distanceKm} km`}
            pinColor={DESIGN_TOKENS.placeAccent}
          />
        ))}

        {nearby?.food.map((f) => (
          <Marker
            key={f.id}
            coordinate={{ latitude: f.lat, longitude: f.lng }}
            title={f.name}
            description={`Food · ₹${f.averageCostForOne}`}
            pinColor={DESIGN_TOKENS.foodAccent}
          />
        ))}

        {nearby?.stays.map((s) => (
          <Marker
            key={s.id}
            coordinate={{ latitude: s.lat, longitude: s.lng }}
            title={s.name}
            description={`Stay · ₹${s.nightlyRateInr}/nt`}
            pinColor={DESIGN_TOKENS.stayAccent}
          />
        ))}
      </MapView>

      <View style={styles.hud}>
        {loading ? (
          <ActivityIndicator size="small" color={DESIGN_TOKENS.placeAccent} />
        ) : (
          <Text style={styles.hudText}>
            H3 Res 9 · {polygons.length} hexes ·{" "}
            {nearby
              ? `${nearby.places.length} places · ${nearby.food.length} food · ${nearby.stays.length} stays`
              : "Offline hex preview"}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  hud: {
    position: "absolute",
    bottom: 16,
    left: 16,
    right: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
  },
  hudText: { fontSize: 12, fontWeight: "700", color: DESIGN_TOKENS.ink, textAlign: "center" },
});
