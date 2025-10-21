# 🎌 Anime Schedule API

A blazing-fast, cache-optimized API to fetch the daily airing anime schedule.  
Perfect for anime apps, dashboards, and hobby projects that need a simple way to know **what anime is airing today**.

---

## 🌐 Live API Endpoint

You can access the live API via:

```
GET https://anime-schedule-api.zechs.workers.dev
```

The data is **cached until the end of the day (EOD)** using Upstash Redis to minimize load and boost performance.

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
          "link": "https://myanimelist.net/anime/12345/example-anime",
          "status": {
            "aired": 5,
            "total": 12
          }
        },
        {
          "title": "Another Show",
          "link": "https://myanimelist.net/anime/67890/another-show",
          "status": {
            "aired": 10,
            "total": 13
          }
        }
      ]
    }
  ]
}
```

### 🧾 Field Descriptions

| Field             | Type      | Description                                     |
|------------------|-----------|--------------------------------------------------|
| `success`         | Boolean   | Indicates if parsing succeeded                  |
| `days`            | Array     | List of days with anime schedule                |
| `day`             | String    | Day of the week (e.g., "monday")                |
| `anime`           | Array     | List of anime airing on that day                |
| `title`           | String    | Title of the anime                              |
| `link`            | String    | Link to the anime's MyAnimeList page            |
| `status.aired`    | Integer   | Number of episodes aired                        |
| `status.total`    | Integer (nullable)   | Total number of episodes planned     |

---

## 📦 Features

- ⚡ Serverless and lightning-fast (powered by **Cloudflare Workers**)
- 🧠 Smart **EOD TTL caching** for optimal efficiency
- 🔒 Minimal configuration for local development
- 📖 Easy to integrate and use in any project

---

## 💻 Local Development

### Install dependencies

```bash
npm install
```

### Setup Workers KV

```bash
npx wrangler kv namespace create zplex
```

### Run locally

```bash
npm run dev
```

### Deploy to Cloudflare

```bash
npm run deploy
```

---

## Usage 📡

```http
GET / HTTP/1.1
```

```http
GET /details HTTP/1.1
```

## 📝 Data Source & Acknowledgements

The data source for this project is the amazing [MyAnimeList forum post](https://myanimelist.net/forum/?topicid=1692966), maintained and updated by the community.

🙏 Huge thanks to **Kenny_Stryker** and everyone else involved in creating and maintaining that post.

This API was built for **personal use** and later open-sourced for the community.  
If the post author or contributors ever raise concerns, I will **gladly take down the public distribution** out of respect.

---
