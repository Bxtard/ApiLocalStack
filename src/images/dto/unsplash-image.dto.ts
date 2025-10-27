export class UnsplashImageDto {
  id: string;
  description: string;
  urls: {
    raw: string;
    full: string;
    regular: string;
    small: string;
    thumb: string;
  };
  user: {
    name: string;
    username: string;
  };
}

export class UnsplashSearchResponseDto {
  total: number;
  total_pages: number;
  results: UnsplashImageDto[];
}
