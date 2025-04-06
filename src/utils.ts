export function getSecondsUntilEndOfUTCDate(): number {
    const now = new Date();
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    return Math.floor((end.getTime() - now.getTime()) / 1000);
}
