import type { Env } from "./types/env";
import { rootHandler } from "./routes/root";
import { detailsHandler } from "./routes/details";
import { archiveHandler, archiveDetailsHandler, warmArchiveDetails } from "./routes/archive";


function withCors(response: Response): Response {
    const headers = new Headers(response.headers);
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "86400"); // 24 hours
    if (!headers.has("Cache-Control")) {
        headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        try {
            return await handleRequest(request, env);
        } catch (err) {
            console.error("Unhandled error:", err);
            return withCors(new Response(
                JSON.stringify({ success: false, error: "Internal Server Error" }),
                { status: 500, headers: { "Content-Type": "application/json" } }
            ));
        }
    },

    // Daily warm-up so the MAL cache stays populated without relying on user traffic.
    async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
        ctx.waitUntil(
            warmArchiveDetails(env).catch((err) =>
                console.error("Scheduled warm-up failed:", err)
            )
        );
    },
} satisfies ExportedHandler<Env>;

async function handleRequest(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET",
                "Access-Control-Allow-Headers": "Content-Type",
                "Access-Control-Max-Age": "86400",
            },
        });
    }

    if (request.method !== "GET") {
        return withCors(new Response(
            JSON.stringify({ success: false, error: "Method Not Allowed" }),
            { status: 405, headers: { "Content-Type": "application/json" } }
        ));
    }

    let response: Response;

    switch (pathname) {
        case "/":
            response = await rootHandler(env);
            break;
        case "/details":
            response = await detailsHandler(env);
            break;
        case "/archive":
            response = await archiveHandler(env);
            break;
        case "/archive/details":
            response = await archiveDetailsHandler(env);
            break;
        default:
            response = new Response(
                JSON.stringify({ success: false, error: "Not Found" }),
                { status: 404, headers: { "Content-Type": "application/json" } }
            );
    }

    return withCors(response);
}
