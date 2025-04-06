import { getAnimeSchedule } from './animeSchedule'

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const data = await getAnimeSchedule()
		return new Response(JSON.stringify(data), {
			status: 200,
			headers: { 'Content-Type': 'application/json' },
		})
	},
} satisfies ExportedHandler<Env>
