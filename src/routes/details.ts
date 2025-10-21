import { getAnimeSchedule } from "../api/animeSchedule";
import { fetchMalData } from "../api/mal";
import { getSecondsUntilEndOfUTCDate } from "../utils/date";
import { getOrSetKV } from "../cache";

export async function detailsHandler(kv: KVNamespace, MYANIMELIST_CLIENT_ID: string) {
    let schedule = await getOrSetKV(
        kv,
        "schedule:today",
        getAnimeSchedule,
        getSecondsUntilEndOfUTCDate()
    );

    const allAnime = schedule.days?.flatMap(d => d.anime) ?? [];
    await fetchMalData(allAnime, kv , MYANIMELIST_CLIENT_ID);

    return new Response(JSON.stringify(schedule), {
        headers: { "Content-Type": "application/json" },
    });
}
