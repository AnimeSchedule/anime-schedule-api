import { getAnimeSchedule } from "../api/animeSchedule";
import { fetchJikanData } from "../api/jikan";
import { getSecondsUntilEndOfUTCDate } from "../utils/date";
import { getOrSetKV } from "../cache";

export async function detailsHandler(kv: KVNamespace) {
    let schedule = await getOrSetKV(
        kv,
        "schedule:today",
        getAnimeSchedule,
        getSecondsUntilEndOfUTCDate()
    );

    const allAnime = schedule.days?.flatMap(d => d.anime) ?? [];
    await fetchJikanData(allAnime, kv);

    return new Response(JSON.stringify(schedule), {
        headers: { "Content-Type": "application/json" },
    });
}
