import { MyAnimeListApiData } from "../types/mal";
import type { BaseAnime } from "../types/baseAnime";

const MYANIMELIST_API = "https://api.myanimelist.net/v2";
const CACHE_KEY = "mal_cache";
const BATCH_SIZE = 10;
const MAX_RETRIES = 2;
const FETCH_TIMEOUT_MS = 10_000;
// Allow up to three attempts per ID while staying within the 50-subrequest limit.
const MAX_FETCH_PER_RUN = 15;

type Logger = (obj: Record<string, any>) => void;

export async function fetchMalData<T extends BaseAnime>(
    animeList: T[],
    kv: KVNamespace,
    MYANIMELIST_CLIENT_ID: string,
    log: Logger = console.log
) {
    const { activeMalIds, malIdToAnimeMap } = extractMalIds(animeList, log);

    const cache = await loadCache(kv, log);
    const allMissing = determineMalIdsToFetch(activeMalIds, malIdToAnimeMap, cache, log);
    const malIdsToFetch = allMissing.slice(0, MAX_FETCH_PER_RUN);

    let cacheUpdated = false;

    if (malIdsToFetch.length > 0) {
        // Persists incrementally so progress survives if the worker is terminated mid-run.
        const fetched = await fetchMalBatch(malIdsToFetch, malIdToAnimeMap, MYANIMELIST_CLIENT_ID, kv, cache, log);
        cacheUpdated = Object.keys(fetched).length > 0;

        // Update anime objects with fetched data
        for (const malId of Object.keys(fetched)) {
            for (const anime of malIdToAnimeMap[malId]) Object.assign(anime as any, fetched[malId]);
        }
    }

    cacheUpdated = removeStaleCacheEntries(cache, activeMalIds, log) || cacheUpdated;

    if (cacheUpdated) {
        await kv.put(CACHE_KEY, JSON.stringify(cache));
        log({ step: "cache_put_complete", totalEntries: Object.keys(cache).length });
    } else {
        log({ step: "cache_unchanged" });
    }

    let remaining = 0;
    for (const malId of activeMalIds) if (!cache[malId]) remaining++;

    log({ step: "fetch_mal_complete", totalFetched: malIdsToFetch.length, remaining });

    return { remaining };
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

/** Fetch a single MAL entry with retry and backoff */
async function fetchSingleMal<T extends BaseAnime>(
    malId: string,
    malIdToAnimeMap: Record<string, T[]>,
    clientId: string,
    log: Logger
): Promise<{ malId: string; data: MyAnimeListApiData } | null> {
    const url = `${MYANIMELIST_API}/anime/${malId}?fields=id,title,main_picture,alternative_titles,synopsis,mean,num_episodes,source,studios,genres,start_date,end_date`;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
            const res = await fetch(url, {
                headers: { "X-MAL-CLIENT-ID": clientId },
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });

            if (res.status === 429) {
                const retryAfter = Math.min(
                    parseInt(res.headers.get("Retry-After") || "1", 10) * 1000,
                    3000
                );
                log({ step: "rate_limited", malId, attempt, retryAfterMs: retryAfter });
                if (attempt < MAX_RETRIES) {
                    await new Promise((r) => setTimeout(r, retryAfter));
                    continue;
                }
                return null;
            }

            if (!res.ok) {
                log({ step: "mal_fetch_failed", malId, status: res.status, attempt });
                if (attempt < MAX_RETRIES) {
                    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
                    continue;
                }
                return null;
            }

            const data = await res.json() as any;
            if (!data) {
                log({ step: "no_data_received", malId });
                return null;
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

            log({ step: "fetched", malId, title: malData.title });
            return { malId, data: malData };
        } catch (err) {
            log({ step: "fetch_error", malId, attempt, error: err });
            if (attempt < MAX_RETRIES) {
                await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
                continue;
            }
        }
    }
    return null;
}

/** Fetch MAL data in batches with retry, persisting the cache after each batch */
async function fetchMalBatch<T extends BaseAnime>(
    malIds: string[],
    malIdToAnimeMap: Record<string, T[]>,
    clientId: string,
    kv: KVNamespace,
    cache: Record<string, MyAnimeListApiData>,
    log: Logger
) {
    const fetchedData: Record<string, MyAnimeListApiData> = {};

    for (let i = 0; i < malIds.length; i += BATCH_SIZE) {
        const batch = malIds.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
            batch.map((malId) => fetchSingleMal(malId, malIdToAnimeMap, clientId, log))
        );

        let batchAdded = false;
        for (const result of results) {
            if (result.status === "fulfilled" && result.value) {
                fetchedData[result.value.malId] = result.value.data;
                cache[result.value.malId] = result.value.data;
                batchAdded = true;
            }
        }

        if (batchAdded) {
            await kv.put(CACHE_KEY, JSON.stringify(cache));
            log({ step: "cache_put_batch", totalEntries: Object.keys(cache).length });
        }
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