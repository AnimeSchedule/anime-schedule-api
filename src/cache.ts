import type { Env } from "./types/env";

export async function getOrSetKV<T>(
    kv: KVNamespace,
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds: number,
    env: Env
): Promise<T> {
    const isDev = env.ENVIRONMENT === "development";

    if (!isDev) {
        const cached = (await kv.get(key, { type: "json" })) as T | null;

        if (cached) {
            console.log(`[KV] HIT: ${key}`);
            return cached;
        }

        console.log(`[KV] MISS: ${key}`);
    } else {
        console.log(`[KV] DEV MODE - bypass cache: ${key}`);
    }

    const data = await fetcher();

    if (!isDev) {
        console.log(`[KV] SET: ${key} (ttl: ${ttlSeconds}s)`);
        await kv.put(key, JSON.stringify(data), {
            expirationTtl: ttlSeconds,
        });
    }

    return data;
}