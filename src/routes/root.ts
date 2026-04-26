import type { Env } from "../types/env";
import { getAnimeSchedule } from "../api/animeSchedule";
import { getSecondsUntilEndOfUTCDate } from "../utils/date";
import { getOrSetKV } from "../cache";

export async function rootHandler(env: Env) {
    const schedule = await getOrSetKV(
        env.anime_schedule_api,
        "schedule:today",
        getAnimeSchedule,
        getSecondsUntilEndOfUTCDate(),
        env
    );

    return new Response(JSON.stringify(schedule), {
        headers: { "Content-Type": "application/json" },
    });
}
