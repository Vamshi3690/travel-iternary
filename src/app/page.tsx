import { getDb } from "@/server/db";
import {
  listCities,
  listFeaturedCountries,
  listTrendingTemplates,
} from "@/server/db/repositories/discovery-repository";
import { GlobalHomeDiscovery } from "@/components/home/GlobalHomeDiscovery";

export const dynamic = "force-dynamic";

export default async function Home() {
  const db = await getDb();
  const [countries, cities, templates] = await Promise.all([
    listFeaturedCountries(db),
    listCities(db),
    listTrendingTemplates(db, 6),
  ]);

  return (
    <GlobalHomeDiscovery
      countries={countries}
      cities={cities}
      templates={templates}
    />
  );
}
