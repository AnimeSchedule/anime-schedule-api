import { getAnimeSchedule } from "../api/animeSchedule";
import { getSecondsUntilEndOfUTCDate } from "../utils/date";
import { getOrSetKV } from "../cache";

export async function rootHandler(kv: KVNamespace) {
    const schedule = await getOrSetKV(
        kv,
        "schedule:today",
        getAnimeSchedule,
        getSecondsUntilEndOfUTCDate()
    );

    return new Response(JSON.stringify(schedule), {
        headers: { "Content-Type": "application/json" },
    });
}
