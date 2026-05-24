import { MyAnimeListApiData } from "../types/mal";

const MYANIMELIST_API = "https://api.myanimelist.net/v2";
const CACHE_KEY = "mal_cache";
const BATCH_SIZE = 5;

type Logger = (obj: Record<string, any>) => void;

export async function fetchMalData<T extends BaseAnime>(
    animeList: T[],
    kv: KVNamespace,
    MYANIMELIST_CLIENT_ID: string,
    log: Logger = console.log
) {
    const { activeMalIds, malIdToAnimeMap } = extractMalIds(animeList, log);

    const cache = await loadCache(kv, log);
    const malIdsToFetch = determineMalIdsToFetch(activeMalIds, malIdToAnimeMap, cache, log);

    let cacheUpdated = false;

    if (malIdsToFetch.length > 0) {
        const fetched = await fetchMalBatch(malIdsToFetch, malIdToAnimeMap, MYANIMELIST_CLIENT_ID, log);
        Object.assign(cache, fetched);
        cacheUpdated = true;

        // Update anime objects with fetched data
        for (const malId of Object.keys(fetched)) {
            for (const anime of malIdToAnimeMap[malId]) Object.assign(anime as any, fetched[malId]);;
        }
    }

    cacheUpdated = removeStaleCacheEntries(cache, activeMalIds, log) || cacheUpdated;

    if (cacheUpdated) {
        await kv.put(CACHE_KEY, JSON.stringify(cache));
        log({ step: "cache_put_complete", totalEntries: Object.keys(cache).length });
    } else {
        log({ step: "cache_unchanged" });
    }

    log({ step: "fetch_mal_complete", totalFetched: malIdsToFetch.length });
    animeList.sort((a: any, b: any) => {
        const aDate = a.end_date ? new Date(a.end_date).getTime() : 0;
        const bDate = b.end_date ? new Date(b.end_date).getTime() : 0;

        if (!a.end_date && !b.end_date) return 0;
        if (!a.end_date) return 1;
        if (!b.end_date) return -1;

        return bDate - aDate;
    });
}

/** Extract MAL IDs from anime URLs and map to Anime objects */
function extractMalIds<T extends BaseAnime>(animeList: T[], log: Logger) {
    const activeMalIds = new Set<string>();
    const malIdToAnimeMap: Record<string, T[]> = {};

    for (const anime of animeList) {
        const match = anime.url.match(/anime\/(\d+)\//);
        if (!match) {
            log({ step: "invalid_anime_url", url: anime.url });
            continue;
        }
        const malId = match[1];
        activeMalIds.add(malId);
        malIdToAnimeMap[malId] ??= [];
        malIdToAnimeMap[malId].push(anime);
    }

    log({ step: "extract_active_mal_ids", count: activeMalIds.size });
    return { activeMalIds, malIdToAnimeMap };
}

/** Load cache from KV */
async function loadCache(kv: KVNamespace, log: Logger) {
    const cachedJson = await kv.get(CACHE_KEY, "json") as Record<string, MyAnimeListApiData> | null;

    const cache = cachedJson ?? {};

    log({
        step: "cache_loaded",
        totalEntries: Object.keys(cache).length
    });

    return cache;
}

/** Determine which MAL IDs need fetching */
function determineMalIdsToFetch<T extends BaseAnime>(
    activeMalIds: Set<string>,
    malIdToAnimeMap: Record<string, T[]>,
    cache: Record<string, MyAnimeListApiData>,
    log: Logger
) {
    const malIdsToFetch: string[] = [];

    for (const malId of activeMalIds) {
        if (cache[malId]) {
            for (const anime of malIdToAnimeMap[malId]) Object.assign(anime, cache[malId]);
        } else {
            malIdsToFetch.push(malId);
        }
    }

    log({ step: "mal_ids_to_fetch", count: malIdsToFetch.length });
    return malIdsToFetch;
}

/** Fetch MAL data in batches */
async function fetchMalBatch<T extends BaseAnime>(
    malIds: string[],
    malIdToAnimeMap: Record<string, T[]>,
    clientId: string,
    log: Logger
) {
    const fetchedData: Record<string, MyAnimeListApiData> = {};

    for (let i = 0; i < malIds.length; i += BATCH_SIZE) {
        const batch = malIds.slice(i, i + BATCH_SIZE);
        await Promise.allSettled(batch.map(async (malId) => {
            const url = `${MYANIMELIST_API}/anime/${malId}?fields=id,title,main_picture,alternative_titles,synopsis,mean,num_episodes,source,studios,genres,start_date,end_date`;

            try {
                const res = await fetch(url, { headers: { "X-MAL-CLIENT-ID": clientId } });
                if (!res.ok) {
                    log({ step: "mal_fetch_failed", malId, status: res.status, response: await res.text() });
                    return;
                }

                const data = await res.json() as any;
                if (!data) {
                    log({ step: "no_data_received", malId });
                    return;
                }

                const malData: MyAnimeListApiData = {
                    id: data.id,
                    title: data.title,
                    title_english: data?.alternative_titles?.en || null,
                    synopsis: data?.synopsis || null,
                    num_episodes: data?.num_episodes || null,
                    score: data?.mean || null,
                    poster_url: data?.main_picture?.large || data?.main_picture?.medium || null,
                    url: malIdToAnimeMap[malId][0].url,
                    source: data?.source || null,
                    studios: data?.studios?.map((s: any) => s.name).join(", ") || null,
                    genres: data?.genres?.map((g: any) => g.name).join(", ") || null,
                    start_date: data?.start_date || null,
                    end_date: data?.end_date || null,
                };
                console.log(`Fetched MAL data for ID ${malId}: ${malData.title} ${malData.end_date}`);

                fetchedData[malId] = malData;
                log({ step: "fetched", malId, title: malData.title });
            } catch (err) {
                log({ step: "fetch_error", malId, error: err });
            }
        }));
    }

    return fetchedData;
}

/** Remove stale cache entries that are no longer active */
function removeStaleCacheEntries(
    cache: Record<string, MyAnimeListApiData>,
    activeMalIds: Set<string>,
    log: Logger
) {
    let removed = false;

    for (const key of Object.keys(cache)) {
        if (!activeMalIds.has(key)) {
            delete cache[key];
            removed = true;
            log({ step: "deleted_stale_cache_entry", malId: key });
        }
    }

    return removed;
}