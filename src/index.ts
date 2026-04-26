import type { Env } from "./types/env";
import { rootHandler } from "./routes/root";
import { detailsHandler } from "./routes/details";
import { archiveHandler, archiveDetailsHandler } from "./routes/archive";


function withCors(response: Response): Response {
    const headers = new Headers(response.headers);
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "86400"); // 24 hours
    return new Response(response.body, { ...response, headers });
}

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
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
            return withCors(new Response("Method Not Allowed", { status: 405 }));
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
                response = new Response("Not Found", { status: 404 });
        }

        return withCors(response);
    },
} satisfies ExportedHandler<Env>;
