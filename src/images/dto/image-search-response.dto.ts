import { UnsplashImageDto } from './unsplash-image.dto';

export class ImageSearchResponseDto {
  total: number;
  totalPages: number;
  results: UnsplashImageDto[];
}
