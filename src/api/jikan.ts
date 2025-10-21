import { Anime } from "../types/anime";
import { JikanData } from "../types/jikan";

const JIKAN_API_URL = "https://api.jikan.moe/v4";

export async function fetchJikanData(animeList: Anime[], kv: KVNamespace) {
    const activeMalIds: Set<string> = new Set();

    // Step 1: Extract active MAL IDs from anime list
    for (const anime of animeList) {
        const match = anime.url.match(/anime\/(\d+)\//);
        if (match) activeMalIds.add(match[1]);
    }

    // Step 2: Get all cached Jikan keys
    const cachedKeys = await kv.list({ prefix: "jikan:" });

    // Step 3: Delete stale caches not in current schedule
    for (const { name } of cachedKeys.keys) {
        const malId = name.replace("jikan:", "");
        if (!activeMalIds.has(malId)) {
            await kv.delete(name);
        }
    }

    // Step 4: Determine which MAL IDs need fetching
    const malIdsToFetch: string[] = [];
    const malIdToAnimeMap: Record<string, Anime[]> = {};

    for (const anime of animeList) {
        const match = anime.url.match(/anime\/(\d+)\//);
        if (!match) continue;

        const malId = match[1];
        const cacheKey = `jikan:${malId}`;

        const cached = (await kv.get(cacheKey, { type: "json" })) as JikanData | null;
        if (cached) {
            Object.assign(anime, cached);
        } else {
            malIdsToFetch.push(malId);
            malIdToAnimeMap[malId] ??= [];
            malIdToAnimeMap[malId].push(anime);
        }
    }

    // Step 5: Fetch missing entries in small batches
    const urls = malIdsToFetch.map((id) => `${JIKAN_API_URL}/anime/${id}`);
    const BATCH_SIZE = 2;

    for (let i = 0; i < urls.length; i += BATCH_SIZE) {
        const batch = urls.slice(i, i + BATCH_SIZE);

        const responses = await Promise.all(
            batch.map((url) =>
                fetch(url)
                    .then((r) => (r.ok ? r.json() : null))
                    .catch(() => null)
            )
        );

        for (let j = 0; j < responses.length; j++) {
            const malId = malIdsToFetch[i + j];
            const data = (responses[j] as any)?.data;
            if (!data) continue;

            const imageUrl =
                data.images?.webp?.large_image_url ??
                data.images?.jpg?.large_image_url ??
                data.images?.webp?.image_url ??
                data.images?.jpg?.image_url ??
                null;

            const jikanData: JikanData = {
                mal_id: data.mal_id,
                title: data.title,
                title_english: data.title_english,
                synopsis: data.synopsis,
                episodes: data.episodes,
                score: data.score,
                poster_url: imageUrl,
                url: data.url,
                source: data.source,
                producers: data.producers.map((p: any) => p.name).join(", "),
                studios: data.studios.map((s: any) => s.name).join(", "),
                themes: data.themes.map((t: any) => t.name).join(", "),
                genres: data.genres.map((g: any) => g.name).join(", "),
            };

            await kv.put(`jikan:${malId}`, JSON.stringify(jikanData));
            for (const a of malIdToAnimeMap[malId]) Object.assign(a, jikanData);
        }

        if (i + BATCH_SIZE < urls.length) await new Promise((r) => setTimeout(r, 1000));
    }
}