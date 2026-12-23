# 🎌 Anime Schedule API

[![CI](https://github.com/AnimeSchedule/anime-schedule-api/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AnimeSchedule/anime-schedule-api/actions/workflows/ci.yml)
[![Deploy Worker](https://github.com/AnimeSchedule/anime-schedule-api/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/AnimeSchedule/anime-schedule-api/actions/workflows/deploy.yml)

A blazing-fast, cache-optimized API to fetch the daily airing anime schedule.  
Perfect for anime apps, dashboards, and hobby projects that need a simple way to know **what anime is airing today**.

---

## 🌐 Live API Endpoint

You can access the live API via:

```

GET https://anime-schedule-api.zechs.workers.dev/

````

The data is **cached until the end of the day (EOD)** using Cloudflare Workers KV to minimize load and boost performance.

### 📦 JSON Response Structure

Example output:

```json
{
  "success": true,
  "days": [
    {
      "day": "monday",
      "anime": [
        {
          "title": "Example Anime Title",
          "url": "https://myanimelist.net/anime/12345/example-anime",
          "status": {
            "aired": 5,
            "total": 12
          }
        },
        {
          "title": "Another Show",
          "url": "https://myanimelist.net/anime/67890/another-show",
          "status": {
            "aired": 10,
            "total": 13
          }
        }
      ]
    }
  ]
}
````

### 🧾 Field Descriptions

| Field          | Type               | Description                          |
| -------------- | ------------------ | ------------------------------------ |
| `success`      | Boolean            | Indicates if parsing succeeded       |
| `days`         | Array              | List of days with anime schedule     |
| `day`          | String             | Day of the week (e.g., "monday")     |
| `anime`        | Array              | List of anime airing on that day     |
| `title`        | String             | Title of the anime                   |
| `url`          | String             | Link to the anime's MyAnimeList page |
| `status.aired` | Integer            | Number of episodes aired             |
| `status.total` | Integer (nullable) | Total number of episodes planned     |

---

## 📦 Features

* ⚡ Serverless and lightning-fast (powered by **Cloudflare Workers**)
* 🧠 Smart **EOD TTL caching** for optimal efficiency
* 🔒 Minimal configuration for local development
* 📖 Easy to integrate and use in any project

---

## 💻 Local Development

Follow these steps to run the project locally:

### 1. Install dependencies

```bash
npm install
```

### 2. Setup Workers KV

Create the KV namespace used for caching:

```bash
npx wrangler kv namespace create anime_schedule_api
```

Update the namespace `id` in `wrangler.jsonc` with the ID returned by Wrangler.

### 3. Configure the MyAnimeList API Client ID

For local development, create `.dev.vars` in the project root:

```dotenv
MYANIMELIST_CLIENT_ID=your-myanimelist-client-id
```

For the deployed Worker, set the secret with:

```bash
npx wrangler secret put MYANIMELIST_CLIENT_ID
```

### 4. Run locally

```bash
npm run dev
```

The API will be available at:

```
http://localhost:8787
```

### 5. Deploy to Cloudflare

```bash
npm run deploy
```

### GitHub Actions deployment

Pushes to `main` run CI independently for its status badge. They also run
**Deploy Worker**, which calls CI again and deploys to Cloudflare only if that
verification succeeds. Manual deploy runs on `main` follow the same gate. Pull
requests run CI without deploying. CI installs locked dependencies, type-checks,
and builds a Worker bundle with Wrangler's dry-run mode.

In the GitHub repository's **Settings → Secrets and variables → Actions**, add:

* `CLOUDFLARE_ACCOUNT_ID`: the account containing the Worker and configured KV namespace.
* `CLOUDFLARE_API_TOKEN`: a Cloudflare API token with permission to deploy the
  Worker in that account (for example, the **Edit Cloudflare Workers** template).
* `WORKER_SUBDOMAIN` (optional): the workers.dev subdomain to mask in deployment
  logs, such as `your-subdomain` from `worker.your-subdomain.workers.dev`.

Configure `MYANIMELIST_CLIENT_ID` as a Cloudflare Worker secret separately, as
described above. The workflow does not provision Worker secrets or the KV namespace.

---

## 📡 Usage

The API exposes four endpoints:

### 🔹 `GET /`

Fetches the daily anime airing schedule.

Example:

```bash
curl https://anime-schedule-api.zechs.workers.dev
```

Response:

```json
{
  "success": true,
  "days": [
    { "day": "monday", "anime": [ ... ] }
  ]
}
```

---

### 🔹 `GET /details`

Fetches detailed information for all currently airing anime using the **MyAnimeList API**.
All responses from MyAnimeList are **cached in Workers KV** to reduce API calls and improve performance.

Example:

```bash
curl https://anime-schedule-api.zechs.workers.dev/details
```

Response:

```json
{
  "success": true,
  "days": [
    {
      "day": "monday",
      "anime": [
        {
          "title": "Sousou no Frieren",
          "url": "https://myanimelist.net/anime/52991",
          "status": { "aired": 28, "total": 28 },
          "id": 52991,
          "title_english": "Frieren: Beyond Journey's End",
          "studios": "Madhouse",
          "genres": "Adventure, Drama, Fantasy"
        }
      ]
    }
  ]
}
```

---

### 🔹 `GET /archive`

Returns the airing archive scraped from the MyAnimeList community schedule.
The response contains `success` and `archive`; archive entries initially include
their title, MyAnimeList URL, and studio.

### 🔹 `GET /archive/details`

Returns the archive progressively enriched with MyAnimeList metadata. The
response includes `complete` and `remaining`; incomplete responses are not
cached by the CDN, and requests fetch up to 15 missing entries at a time.
The app polls while enrichment is in progress. A daily Cloudflare Cron Trigger
also warms the archive cache at 00:05 UTC.

---

## 🙏 Data Source & Acknowledgements

* The data source for this project is the amazing [MyAnimeList forum post](https://myanimelist.net/forum/?topicid=1692966), maintained and updated by the community.
  🙏 Huge thanks to **Kenny_Stryker** and everyone else involved in creating and maintaining that post.

* Additional anime metadata is provided by the [MyAnimeList API](https://myanimelist.net/apiconfig/references/api/v2).
  MyAnimeList responses are cached in Workers KV for `/details` and `/archive/details`.

This API was built for **personal use** and later open-sourced for the community.
If the post author or contributors ever raise concerns, the public distribution will be **gladly taken down** out of respect.

---
