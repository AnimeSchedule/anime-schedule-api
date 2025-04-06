import { getAnimeSchedule } from './animeSchedule';
import { Redis } from '@upstash/redis/cloudflare';
import { getSecondsUntilEndOfUTCDate } from './utils';

type RedisEnv = {
	UPSTASH_REDIS_REST_URL: string;
	UPSTASH_REDIS_REST_TOKEN: string;
};

export default {
	async fetch(request: Request, env: RedisEnv, ctx: ExecutionContext): Promise<Response> {
		const redis = Redis.fromEnv(env);
		const cacheKey = 'anime:schedule:today';

		// Try to get from Redis
		const cached = await redis.get(cacheKey);
		if (cached) {
			return new Response(JSON.stringify(cached), {
				headers: {
					'Content-Type': 'application/json',
					'X-Cache': 'HIT',
				},
			});
		}

		// Get fresh data
		const data = await getAnimeSchedule();

		// Calculate TTL until end of UTC day
		const ttl = getSecondsUntilEndOfUTCDate();

		// Store in Redis with TTL
		await redis.set(cacheKey, data, { ex: ttl });

		return new Response(JSON.stringify(data), {
			headers: {
				'Content-Type': 'application/json',
				'X-Cache': 'MISS',
			},
		});
	},
} satisfies ExportedHandler<RedisEnv>;
