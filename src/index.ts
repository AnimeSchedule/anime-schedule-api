import { getAnimeSchedule, Schedule, DaySchedule, Anime } from './animeSchedule';
import { getSecondsUntilEndOfUTCDate } from './utils';

type Env = {
	anime_schedule_api: KVNamespace;
};

// Jikan API data type
type JikanData = {
	title: string;
	title_english: string | null;
	synopsis: string | null;
	episodes: number | null;
	status: string | null;
	score: number | null;
	images: string;
	genres: string;
};

// Helper: rate-limited fetch for Jikan API
async function fetchWithRateLimit<T>(
	urls: string[],
	limitPerSecond = 3
): Promise<(T | null)[]> {
	const results: (T | null)[] = [];
	for (let i = 0; i < urls.length; i += limitPerSecond) {
		const batch = urls.slice(i, i + limitPerSecond);
		const batchResults: (T | null)[] = await Promise.all(
			batch.map((url) =>
				fetch(url)
					.then((res) => res.json() as Promise<T>)
					.catch(() => null)
			)
		);
		results.push(...batchResults);
		if (i + limitPerSecond < urls.length) await new Promise((r) => setTimeout(r, 1000));
	}
	return results;
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);

		// Root endpoint: schedule only
		if (url.pathname === '/') {
			const scheduleKey = 'schedule:today';
			let schedule = (await env.anime_schedule_api.get(scheduleKey, { type: 'json' })) as Schedule | null;

			if (schedule) {
				return new Response(JSON.stringify(schedule), {
					headers: { 'Content-Type': 'application/json', 'X-Cache': 'HIT' },
				});
			}

			schedule = await getAnimeSchedule();
			const ttlSeconds = getSecondsUntilEndOfUTCDate();
			await env.anime_schedule_api.put(scheduleKey, JSON.stringify(schedule), { expirationTtl: ttlSeconds });

			return new Response(JSON.stringify(schedule), {
				headers: { 'Content-Type': 'application/json', 'X-Cache': 'MISS' },
			});
		}

		// /details endpoint: schedule + Jikan enriched
		if (url.pathname === '/details') {
			const scheduleKey = 'schedule:today';
			let schedule = (await env.anime_schedule_api.get(scheduleKey, { type: 'json' })) as Schedule | null;

			if (!schedule) {
				schedule = await getAnimeSchedule();
				const ttlSeconds = getSecondsUntilEndOfUTCDate();
				await env.anime_schedule_api.put(scheduleKey, JSON.stringify(schedule), { expirationTtl: ttlSeconds });
			}

			if (!schedule.days) schedule.days = [];

			// Gather all MAL IDs that need fetching
			const allAnime = schedule.days.flatMap((day: DaySchedule) => day.anime);
			const malIdsToFetch: string[] = [];
			const malIdToAnimeMap: Record<string, Anime[]> = {};

			for (const anime of allAnime) {
				const match = anime.link.match(/anime\/(\d+)\//);
				if (!match) continue;
				const malId = match[1];
				const kvKey = `jikan:${malId}`;

				const cached = (await env.anime_schedule_api.get(kvKey, { type: 'json' })) as JikanData | null;
				if (cached) {
					Object.assign(anime, cached);
				} else {
					malIdsToFetch.push(malId);
					if (!malIdToAnimeMap[malId]) malIdToAnimeMap[malId] = [];
					malIdToAnimeMap[malId].push(anime);
				}
			}

			// Fetch missing Jikan data safely (rate-limited)
			const urls = malIdsToFetch.map((id) => `https://api.jikan.moe/v4/anime/${id}`);
			const jikanResponses = await fetchWithRateLimit<{ data: any }>(urls, 3);

			// Store in KV and attach to anime
			for (let i = 0; i < malIdsToFetch.length; i++) {
				const malId = malIdsToFetch[i];
				const response = jikanResponses[i];
				if (!response || !response.data) continue;

				const data = response.data;
				const jikanData: JikanData = {
					title: data.title,
					title_english: data.title_english,
					synopsis: data.synopsis,
					episodes: data.episodes,
					status: data.status,
					score: data.score,
					images: data.images.jpg.image_url,
					genres: data.genres.map((g: any) => g.name).join(', '),
				};

				// Cache in KV
				await env.anime_schedule_api.put(`jikan:${malId}`, JSON.stringify(jikanData));

				// Attach to all relevant anime objects
				malIdToAnimeMap[malId].forEach((animeObj) => {
					(animeObj as any).jikan = jikanData;
				});
			}

			// Cleanup old Jikan entries not in today's schedule
			const todayMalIds = new Set(
				allAnime.map((a) => a.link.match(/anime\/(\d+)\//)?.[1]).filter(Boolean)
			);
			const kvList = await env.anime_schedule_api.list({ prefix: 'jikan:' });
			await Promise.all(
				kvList.keys.map(async (key) => {
					const id = key.name.replace('jikan:', '');
					if (!todayMalIds.has(id)) await env.anime_schedule_api.delete(key.name);
				})
			);

			return new Response(JSON.stringify(schedule), {
				headers: { 'Content-Type': 'application/json', 'X-Cache': 'DETAILS' },
			});
		}

		return new Response('Not Found', { status: 404 });
	},
} satisfies ExportedHandler<Env>;
