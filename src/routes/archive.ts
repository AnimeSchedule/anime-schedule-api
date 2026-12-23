import type { Env } from "../types/env";
import { getAiredArchive } from "../api/animeSchedule";
import { getSecondsUntilEndOfUTCDate } from "../utils/date";
import { getOrSetKV } from "../cache";
import { fetchMalData } from "../api/mal";

export async function archiveHandler(env: Env) {
    const archive = await getOrSetKV(
        env.anime_schedule_api,
        "aired_archive",
        getAiredArchive,
        getSecondsUntilEndOfUTCDate(),
        env
    );

    return new Response(JSON.stringify(archive), {
        headers: { "Content-Type": "application/json" },
    });
}


export async function archiveDetailsHandler(env: Env) {
    const { archive, remaining } = await warmArchiveDetails(env);

    const complete = remaining === 0;
    const body = { ...archive, complete, remaining };

    return new Response(JSON.stringify(body), {
        headers: {
            "Content-Type": "application/json",
            // Don't let the CDN pin an incomplete payload; only cache once fully enriched.
            "Cache-Control": complete
                ? "public, max-age=300, stale-while-revalidate=60"
                : "no-store",
        },
    });
}

// Loads the archive and enriches a capped chunk of missing items from MAL. Shared by the
// request handler and the daily cron warm-up.
export async function warmArchiveDetails(env: Env) {
    const archive = await getOrSetKV(
        env.anime_schedule_api,
        "aired_archive_details",
        getAiredArchive,
        getSecondsUntilEndOfUTCDate(),
        env
    );

    const allAnime = archive.archive ?? [];

    const hasMissing = allAnime.some(
        (anime: any) => !("id" in anime)
    );

    let remaining = 0;

    if (hasMissing) {
        ({ remaining } = await fetchMalData(
            allAnime,
            env.anime_schedule_api,
            env.MYANIMELIST_CLIENT_ID
        ));

        await env.anime_schedule_api.put(
            "aired_archive_details",
            JSON.stringify(archive),
            { expirationTtl: getSecondsUntilEndOfUTCDate() }
        );
    }

    return { archive, remaining };
}