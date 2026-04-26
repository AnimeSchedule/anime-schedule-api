import type { Env } from "../types/env";
import { getAnimeSchedule } from "../api/animeSchedule";
import { fetchMalData } from "../api/mal";
import { getSecondsUntilEndOfUTCDate } from "../utils/date";
import { getOrSetKV } from "../cache";

export async function detailsHandler(env: Env) {
    let schedule = await getOrSetKV(
        env.anime_schedule_api,
        "schedule:today",
        getAnimeSchedule,
        getSecondsUntilEndOfUTCDate(),
        env
    );

    const allAnime = schedule.days?.flatMap(d => d.anime) ?? [];
    await fetchMalData(allAnime, env.anime_schedule_api, env.MYANIMELIST_CLIENT_ID);

    return new Response(JSON.stringify(schedule), {
        headers: { "Content-Type": "application/json" },
    });
}
