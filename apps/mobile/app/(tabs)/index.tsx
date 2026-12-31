import { Link } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DESIGN_TOKENS } from "@wayfound/shared";
import { API_BASE_URL } from "@/lib/api";

export default function HomeScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>WAYFOUND GUIDES · MOBILE</Text>
      <Text style={styles.title}>Where should your next trip begin?</Text>
      <Text style={styles.subtitle}>
        Synced directly with the Next.js REST API and Neon PostgreSQL—no database credentials stored on device.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Connected Backend</Text>
        <Text style={styles.mono}>{API_BASE_URL}</Text>
      </View>

      <View style={styles.quickGrid}>
        <Link href="/(tabs)/plan" asChild>
          <Pressable style={[styles.tile, { borderLeftColor: DESIGN_TOKENS.placeAccent }]}>
            <Text style={styles.tileIcon}>📅</Text>
            <Text style={styles.tileTitle}>Itineraries</Text>
            <Text style={styles.tileSub}>Synced trips &amp; smart plans</Text>
          </Pressable>
        </Link>
        <Link href="/(tabs)/food" asChild>
          <Pressable style={[styles.tile, { borderLeftColor: DESIGN_TOKENS.foodAccent }]}>
            <Text style={styles.tileIcon}>🍜</Text>
            <Text style={styles.tileTitle}>Food &amp; Cafés</Text>
            <Text style={styles.tileSub}>Breakfast, lunch, snacks &amp; dinner</Text>
          </Pressable>
        </Link>
        <Link href="/(tabs)/stays" asChild>
          <Pressable style={[styles.tile, { borderLeftColor: DESIGN_TOKENS.stayAccent }]}>
            <Text style={styles.tileIcon}>🛏️</Text>
            <Text style={styles.tileTitle}>Stays</Text>
            <Text style={styles.tileSub}>Budget, boutique &amp; luxury anchors</Text>
          </Pressable>
        </Link>
        <Link href="/(tabs)/map" asChild>
          <Pressable style={[styles.tile, { borderLeftColor: DESIGN_TOKENS.ink }]}>
            <Text style={styles.tileIcon}>🗺️</Text>
            <Text style={styles.tileTitle}>H3 Area Map</Text>
            <Text style={styles.tileSub}>Native map with hex overlays</Text>
          </Pressable>
        </Link>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DESIGN_TOKENS.canvas },
  content: { padding: 20, gap: 14 },
  eyebrow: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2, color: DESIGN_TOKENS.placeAccent },
  title: { fontSize: 28, fontWeight: "800", color: DESIGN_TOKENS.ink, lineHeight: 34 },
  subtitle: { fontSize: 14, color: DESIGN_TOKENS.muted, lineHeight: 20 },
  card: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    gap: 4,
  },
  cardTitle: { fontSize: 12, fontWeight: "700", color: DESIGN_TOKENS.ink },
  mono: { fontSize: 12, color: DESIGN_TOKENS.muted },
  quickGrid: { gap: 12, marginTop: 4 },
  tile: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: DESIGN_TOKENS.surface,
    borderWidth: 1,
    borderColor: DESIGN_TOKENS.border,
    borderLeftWidth: 4,
    gap: 4,
  },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontSize: 16, fontWeight: "700", color: DESIGN_TOKENS.ink },
  tileSub: { fontSize: 12, color: DESIGN_TOKENS.muted },
});
