# 🎌 Anime Schedule API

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

Add the generated namespace ID to your `wrangler.jsonc`:

```json
"kv_namespaces": [
	{
		"binding": "anime_schedule_api",
		"id": "<your-namespace-id>"
	}
]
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

---

## 📡 Usage

The API exposes two main endpoints:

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

Fetches detailed information for all currently airing anime using the **Jikan API**.
All responses from Jikan are **cached in Workers KV** to reduce API calls and improve performance.

Example:

```bash
curl https://anime-schedule-api.zechs.workers.dev/details
```

Response:

```json
{
  "success": true,
  "data": [
    {
      "title": "Sousou no Frieren",
      "mal_id": 52991,
      "episodes": 28,
      "studios": ["Madhouse"],
      "genres": ["Adventure", "Drama", "Fantasy"]
    }
  ]
}
```

---

## 🙏 Data Source & Acknowledgements

* The data source for this project is the amazing [MyAnimeList forum post](https://myanimelist.net/forum/?topicid=1692966), maintained and updated by the community.
  🙏 Huge thanks to **Kenny_Stryker** and everyone else involved in creating and maintaining that post.

* Additional anime metadata provided by the [Jikan API](https://jikan.moe/), an open-source MyAnimeList API wrapper.
  **All Jikan responses are cached in Workers KV when using the `/details` endpoint.**

This API was built for **personal use** and later open-sourced for the community.
If the post author or contributors ever raise concerns, the public distribution will be **gladly taken down** out of respect.

---