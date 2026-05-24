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

    const missingAnime = allAnime.filter(
        (anime: any) =>
            !anime.mal_data &&
            !anime.malDetails &&
            !anime.score
    );

    if (missingAnime.length > 0) {
        await fetchMalData(
            missingAnime,
            env.anime_schedule_api,
            env.MYANIMELIST_CLIENT_ID
        );
    }

    return new Response(JSON.stringify(archive), {
        headers: {
            "Content-Type": "application/json",
        },
    });
}