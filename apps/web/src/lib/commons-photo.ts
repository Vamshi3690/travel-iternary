export type CommonsPhoto = { thumbnail: string; page: string; title: string };

type CommonsResponse = {
  query?: {
    pages?: Record<string, { title?: string; imageinfo?: Array<{ thumburl?: string; descriptionurl?: string }> }>;
  };
};

const photoCache = new Map<string, Promise<CommonsPhoto | null>>();

export function findCommonsPhoto(name: string) {
  const cached = photoCache.get(name);
  if (cached) return cached;

  const request = fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`"${name}" Hyderabad`)}&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url&iiurlwidth=1200&format=json&origin=*`, { credentials: "omit" })
    .then(async (response): Promise<CommonsPhoto | null> => {
      if (!response.ok) return null;
      const result = await response.json() as CommonsResponse;
      const pages = Object.values(result.query?.pages ?? {});
      const normalizedName = name.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
      const nameParts = name.toLocaleLowerCase().split(/[^a-z0-9]+/).filter((part) => part.length > 2);
      const matching = pages.find((page) => {
        const title = (page.title ?? "").toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
        return title.includes(normalizedName) || (nameParts.length > 1 && nameParts.every((part) => title.includes(part)));
      });
      const image = matching?.imageinfo?.[0];
      if (!image?.thumburl || !image.descriptionurl) return null;
      return { thumbnail: image.thumburl, page: image.descriptionurl, title: matching?.title ?? name };
    })
    .catch(() => null);

  photoCache.set(name, request);
  return request;
}
