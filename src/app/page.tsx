import { getDb } from "@/server/db";
import {
  getFallbackDiscoveryData,
  listCities,
  listFeaturedCountries,
  listTrendingTemplates,
} from "@/server/db/repositories/discovery-repository";
import { logger } from "@/server/lib/logger";
import { GlobalHomeDiscovery } from "@/components/home/GlobalHomeDiscovery";

export const dynamic = "force-dynamic";

export default async function Home() {
  let countries;
  let cities;
  let templates;

  try {
    const db = await getDb();
    [countries, cities, templates] = await Promise.all([
      listFeaturedCountries(db),
      listCities(db),
      listTrendingTemplates(db, 6),
    ]);
  } catch (err) {
    logger.warn({ err }, "Neon unreachable on Home SSR; serving starter discovery fallback");
    ({ countries, cities, templates } = getFallbackDiscoveryData());
  }

  return (
    <GlobalHomeDiscovery
      countries={countries}
      cities={cities}
      templates={templates}
    />
  );
}
