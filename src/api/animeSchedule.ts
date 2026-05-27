import { parseHTML } from "linkedom";
import { Schedule, Anime } from "../types/anime";
import { Archive, ArchiveAnime } from "../types/archive";

const MAL_POST_LINK = "https://myanimelist.net/forum/?goto=post&topicid=1692966&id=53221626";

async function fetchForumPost() {
    const response = await fetch(MAL_POST_LINK, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;

    const text = await response.text();
    const { document } = parseHTML(text);
    return document;
}

export async function getAnimeSchedule(): Promise<Schedule> {
    try {
        const document = await fetchForumPost();
        if (!document) return { success: false };

        const postBlock = document
            .getElementById("msg53221626")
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
                const url = anchor.getAttribute("href") ?? "";

                const fullText = animeLi.textContent || "";
                const episodeMatch = fullText.match(/Episodes: (\d+)(?:\/(\d+))?/i);
                const aired = episodeMatch ? parseInt(episodeMatch[1]) : 0;
                const total = episodeMatch && episodeMatch[2] ? parseInt(episodeMatch[2]) : null;

                animeList.push({
                    title,
                    url,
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

export async function getAiredArchive(): Promise<Archive> {
    try {
        const document = await fetchForumPost();
        if (!document) return { success: false };

        const spoilers = document
            .getElementById("msg53221626")
            ?.querySelectorAll(".spoiler");

        if (!spoilers || spoilers.length === 0) return { success: false };

        const archive = { success: true, archive: [] as ArchiveAnime[] };

        for (const spoiler of spoilers) {
            const ul = spoiler.querySelector("ul");
            if (!ul) continue;

            const archiveList: ArchiveAnime[] = [];

            for (const animeLi of ul.querySelectorAll("li")) {
                const anchor = animeLi.querySelector("a");
                if (!anchor) continue;

                const title = anchor.textContent ?? "Unknown";
                const url = anchor.getAttribute("href") ?? "";

                const fullText = animeLi.textContent || "";
                const studioMatch = fullText.match(/\(([^()]+)\)\s*$/);
                const studio = studioMatch ? studioMatch[1].trim() : "Unknown";

                archiveList.push({
                    title,
                    url,
                    studio: studio,
                });
            }
            archive.archive?.push(...archiveList);
        }

        archive.archive?.sort((a, b) => a.title.localeCompare(b.title));
        return archive;
    } catch (err) {
        console.error("Error:", err);
        return { success: false };
    }
}