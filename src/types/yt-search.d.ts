declare module "yt-search" {
  export interface VideoSearchResult {
    videoId: string;
    title: string;
    seconds: number;
    views?: number;
    timestamp?: string;
    description?: string;
    thumbnail?: string;
    image?: string;
    url?: string;
    ago?: string;
    uploadDate?: string;
    duration?: {
      seconds?: number;
      timestamp?: string;
    };
    author?: {
      name?: string;
      url?: string;
    };
  }

  export interface SearchResult {
    videos: VideoSearchResult[];
  }

  function ytSearch(query: string): Promise<SearchResult>;
  function ytSearch(options: { videoId: string }): Promise<VideoSearchResult>;
  export default ytSearch;
}
