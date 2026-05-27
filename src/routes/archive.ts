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

    if (hasMissing) {
        await fetchMalData(
            allAnime,
            env.anime_schedule_api,
            env.MYANIMELIST_CLIENT_ID
        );

        await env.anime_schedule_api.put(
            "aired_archive_details",
            JSON.stringify(archive),
            { expirationTtl: getSecondsUntilEndOfUTCDate() }
        );
    }

    return new Response(JSON.stringify(archive), {
        headers: {
            "Content-Type": "application/json",
        },
    });
}