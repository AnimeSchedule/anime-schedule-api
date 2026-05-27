export type MyAnimeListApiData = {
    id: number,
    title: string;
    title_english: string | null;
    synopsis: string | null;
    num_episodes: number | null;
    score: number | null;
    poster_url: string | null;
    url: string; 
    source: string | null;
    studios: string | null;
    genres: string | null;
    start_date: string | null;
    end_date: string | null;
};
