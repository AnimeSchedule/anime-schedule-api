export type Archive = {
    success: boolean;
    archive?: ArchiveAnime[];
};

export type ArchiveAnime = {
    title: string;
    url: string;
    studio: string;
};