// Address suggestions and the shared phone format.
//
// Suggestions come from three places, best available first:
//   1. Google Places Autocomplete, when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set.
//   2. Photon (OpenStreetMap geocoding), biased to Tennessee. No key needed.
//   3. A local list of real Tennessee streets, so something useful shows on the first keystroke
//      and the field still works with no network at all.

/** `6155550000` → `615-555-0000`, formatted as far as the digits go. A leading US `1` is dropped. */
export function formatPhone(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("1")) d = d.slice(1);
  d = d.slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

// ── Local Tennessee streets ──────────────────────────────────

const STREETS: Record<string, { zip: string; streets: string[] }> = {
  Maryville: {
    zip: "37803",
    streets: ["Montvale Station Rd", "Montvale Rd", "Sevierville Rd", "Old Niles Ferry Rd", "Quail Hollow Rd", "Sandy Springs Rd", "Wilkinson Pike", "Court St", "Morganton Rd", "Big Springs Rd", "Carpenters Grade Rd", "Wildwood Rd", "E Broadway Ave", "W Lamar Alexander Pkwy", "Tuckaleechee Pike", "Peppermint Hills Dr", "Laurel Ridge Ct", "Calderwood Hwy", "Six Mile Rd", "Mint Rd"],
  },
  Knoxville: {
    zip: "37919",
    streets: ["Kingston Pike", "Northshore Dr", "Sutherland Ave", "Lyons View Pike", "Westland Dr", "Cedar Bluff Rd", "Chapman Hwy", "Middlebrook Pike", "Papermill Dr", "Ebenezer Rd"],
  },
  "Spring Hill": {
    zip: "37174",
    streets: ["Main St", "Duplex Rd", "Port Royal Rd", "Buckner Ln", "Kedron Rd", "Beechcroft Rd", "Campbell Station Pkwy", "Wilkes Ln"],
  },
  Franklin: {
    zip: "37064",
    streets: ["Main St", "Columbia Ave", "Hillsboro Rd", "Murfreesboro Rd", "Lewisburg Pike", "Carothers Pkwy", "Mack Hatcher Pkwy", "Boyd Mill Ave", "Fair St"],
  },
  Nashville: {
    zip: "37215",
    streets: ["Hillsboro Pike", "Belmont Blvd", "Woodmont Blvd", "Granny White Pike", "West End Ave", "Charlotte Pike", "Gallatin Pike", "Franklin Pike", "Harding Pike", "12th Ave S"],
  },
};

const LOCAL = Object.entries(STREETS).flatMap(([city, c]) => c.streets.map((street) => ({ street, city, zip: c.zip, hay: `${street} ${city}`.toLowerCase() })));

/** Instant matches from the local street list. A typed house number is kept on every suggestion. */
export function localSuggestions(input: string, limit = 5): string[] {
  const m = /^\s*(\d+[a-zA-Z]?)?\s*(.*)$/.exec(input);
  const number = m?.[1] ?? "";
  const words = (m?.[2] ?? "").toLowerCase().replace(/[.,]/g, " ").split(/\s+/).filter(Boolean);
  if (!number && !words.length) return [];
  const score = (hay: string) => {
    const parts = hay.split(" ");
    let total = 0;
    for (const w of words) {
      const at = parts.findIndex((p) => p.startsWith(w));
      if (at < 0) return -1;
      // A match on the first word of the street name ranks above one further in.
      total += at === 0 ? 3 : 1;
    }
    return total;
  };
  return LOCAL.map((s) => ({ s, n: score(s.hay) }))
    .filter((x) => x.n >= 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, limit)
    .map(({ s }) => `${number ? `${number} ` : ""}${s.street}, ${s.city}, TN ${s.zip}`);
}

// ── Live geocoding ───────────────────────────────────────────

/** OpenStreetMap suggestions (Photon, then Nominatim), fetched through this app's own /api/geocode so no browser origin rules apply. */
async function osm(input: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch(`/api/geocode?q=${encodeURIComponent(input.trim())}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as { suggestions?: string[] };
  return data.suggestions ?? [];
}

const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

/** Google Places Autocomplete (New), used only when a key is configured. */
async function google(input: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": GOOGLE_KEY ?? "" },
    body: JSON.stringify({
      input,
      includedRegionCodes: ["us"],
      includedPrimaryTypes: ["street_address", "premise", "subpremise", "route"],
      locationBias: { circle: { center: { latitude: 35.75, longitude: -83.97 }, radius: 50000 } },
    }),
  });
  if (!res.ok) throw new Error(`Places autocomplete ${res.status}`);
  const data = (await res.json()) as { suggestions?: { placePrediction?: { text?: { text?: string } } }[] };
  return (data.suggestions ?? []).flatMap((s) => (s.placePrediction?.text?.text ? [s.placePrediction.text.text.replace(/, USA$/, "")] : []));
}

/** Live suggestions for what has been typed so far. Never throws: a failed lookup is just no extra rows. */
export async function remoteSuggestions(input: string, signal: AbortSignal): Promise<string[]> {
  try {
    if (GOOGLE_KEY) {
      try {
        return await google(input, signal);
      } catch (e) {
        if (signal.aborted) throw e;
        // Bad key or quota: fall through to the keyless geocoder.
      }
    }
    return await osm(input, signal);
  } catch {
    return [];
  }
}

export const ADDRESS_SOURCE = GOOGLE_KEY ? "Google" : "OpenStreetMap";

// ── Photos ───────────────────────────────────────────────────

/** A picked or captured photo as a small JPEG data URL, so it fits in localStorage and syncs across tabs. */
export function shrinkImage(file: File, max = 560): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as a photo."));
    };
    img.src = url;
  });
}
