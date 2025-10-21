import { JikanData } from "./jikan";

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
    url: string;
    status: {
        aired: number;
        total: number | null;
    };
};