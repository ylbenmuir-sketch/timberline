// Same-origin address lookup for AddressAutocomplete. The public OpenStreetMap geocoders turn away
// some browser origins, so the lookup runs here and the page only ever talks to its own server.

const STATE_ABBR: Record<string, string> = { Tennessee: "TN", Kentucky: "KY", Georgia: "GA", Alabama: "AL", "North Carolina": "NC", Virginia: "VA", Mississippi: "MS", Arkansas: "AR", Missouri: "MO" };
const HEADERS = { "User-Agent": "address-autocomplete/1.0", Accept: "application/json" };
// Blount County sits at about 35.75, -83.97; the box is the state of Tennessee.
const TN = { west: -90.31, south: 34.98, east: -81.65, north: 36.68 };

interface PhotonFeature {
  properties: { countrycode?: string; housenumber?: string; street?: string; name?: string; city?: string; town?: string; village?: string; county?: string; state?: string; postcode?: string; type?: string };
}
interface NominatimRow {
  address?: { house_number?: string; road?: string; city?: string; town?: string; village?: string; hamlet?: string; county?: string; state?: string; postcode?: string };
}

const line = (number: string | undefined, street: string, city: string, state: string | undefined, zip: string | undefined) =>
  `${number ? `${number} ` : ""}${street}, ${city}, ${STATE_ABBR[state ?? ""] ?? state ?? "TN"}${zip ? ` ${zip}` : ""}`;

async function photon(q: string, typed: string | undefined, signal: AbortSignal): Promise<string[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en&lat=35.75&lon=-83.97&bbox=${TN.west},${TN.south},${TN.east},${TN.north}`;
  const res = await fetch(url, { signal, headers: HEADERS });
  if (!res.ok) throw new Error(`photon ${res.status}`);
  const data = (await res.json()) as { features?: PhotonFeature[] };
  return (data.features ?? []).flatMap((f) => {
    const p = f.properties;
    if (p.countrycode && p.countrycode !== "US") return [];
    const street = p.street ?? (p.type === "street" ? p.name : undefined);
    const city = p.city ?? p.town ?? p.village ?? p.county;
    return street && city ? [line(p.housenumber ?? typed, street, city, p.state, p.postcode)] : [];
  });
}

async function nominatim(q: string, typed: string | undefined, signal: AbortSignal): Promise<string[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=us&limit=6&bounded=1&viewbox=${TN.west},${TN.north},${TN.east},${TN.south}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal, headers: HEADERS });
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const rows = (await res.json()) as NominatimRow[];
  return rows.flatMap((r) => {
    const a = r.address ?? {};
    const city = a.city ?? a.town ?? a.village ?? a.hamlet ?? a.county;
    return a.road && city ? [line(a.house_number ?? typed, a.road, city, a.state, a.postcode)] : [];
  });
}

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 3) return Response.json({ suggestions: [] });
  const typed = /^(\d+[a-zA-Z]?)\s/.exec(q)?.[1];
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(4000)]);
  let suggestions: string[] = [];
  try {
    suggestions = await photon(q, typed, signal);
  } catch {
    try {
      suggestions = await nominatim(q, typed, signal);
    } catch {
      // Both geocoders unavailable: the form still has its instant local suggestions.
    }
  }
  // Only real answers are cached; an empty one may just be a geocoder having a bad minute.
  const cache = suggestions.length ? "public, max-age=300, s-maxage=86400" : "no-store";
  return Response.json({ suggestions: [...new Set(suggestions)].slice(0, 6) }, { headers: { "Cache-Control": cache } });
}
