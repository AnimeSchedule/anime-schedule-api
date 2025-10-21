import { rootHandler } from "./routes/root";
import { detailsHandler } from "./routes/details";

type Env = {
    anime_schedule_api: KVNamespace,
    MYANIMELIST_CLIENT_ID: string
};


export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const pathname = new URL(request.url).pathname;

        switch (pathname) {
            case "/":
                return rootHandler(env.anime_schedule_api);
            case "/details":
                return detailsHandler(env.anime_schedule_api, env.MYANIMELIST_CLIENT_ID);
            default:
                return new Response("Not Found", { status: 404 });
        }
    }
} satisfies ExportedHandler<Env>;
