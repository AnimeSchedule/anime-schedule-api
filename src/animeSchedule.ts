import { parseHTML } from "linkedom";

export type Schedule = {
    success: boolean;
    days?: DaySchedule[];
};

export type DaySchedule = {
    day: string;
    anime: Anime[];
};

export type Anime = {
    title: string;
    link: string;
    status: {
        aired: number;
        total: number | null;
    };
};

const MAL_POST_LINK = "https://myanimelist.net/forum/?topicid=1692966";
export async function getAnimeSchedule(): Promise<Schedule> {
    try {
        const response = await fetch(MAL_POST_LINK);
        if (!response.ok) return { success: false };

        const text = await response.text();
        const { document } = parseHTML(text);

        const postBlock = document
            .getElementById("message53221626")
            ?.querySelectorAll("ul");

        if (!postBlock || postBlock.length === 0) return { success: false };

        const schedule: Schedule = { success: true, days: [] };

        const mainListItems = postBlock[0].children;

        for (const li of mainListItems) {
            const firstChild = li.childNodes[0];
            const dayText = firstChild?.textContent?.trim().toLowerCase();

            // Skip if day is invalid
            if (
                !dayText ||
                ![
                    "monday",
                    "tuesday",
                    "wednesday",
                    "thursday",
                    "friday",
                    "saturday",
                    "sunday",
                ].includes(dayText)
            )
                continue;

            const nestedUl = li.querySelector("ul");
            if (!nestedUl) continue;

            const animeList: Anime[] = [];

            for (const animeLi of nestedUl.querySelectorAll("li")) {
                const anchor = animeLi.querySelector("a");
                if (!anchor) continue;

                const title = anchor.textContent ?? "Unknown";
                const link = anchor.getAttribute("href") ?? "";

                const fullText = animeLi.textContent || "";
                const episodeMatch = fullText.match(/Episodes: (\d+)(?:\/(\d+))?/i);
                const aired = episodeMatch ? parseInt(episodeMatch[1]) : 0;
                const total = episodeMatch && episodeMatch[2] ? parseInt(episodeMatch[2]) : null;

                animeList.push({
                    title,
                    link,
                    status: {
                        aired,
                        total,
                    },
                });
            }
             
            animeList.sort((a, b) => a.title.localeCompare(b.title));

            schedule.days?.push({
                day: dayText,
                anime: animeList,
            });
        }

        return schedule;
    } catch (err) {
        console.error("Error:", err);
        return { success: false };
    }
}