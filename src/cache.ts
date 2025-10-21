export async function getOrSetKV<T>(
    kv: KVNamespace,
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds: number
): Promise<T> {
    const cached = (await kv.get(key, { type: 'json' })) as T | null;
    if (cached) return cached;

    const data = await fetcher();
    await kv.put(key, JSON.stringify(data), { expirationTtl: ttlSeconds });
    return data;
}
