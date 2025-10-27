import { Injectable, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { AppConfigService } from '../../common/services/app-config.service';
import { UnsplashSearchResponseDto } from '../dto';

@Injectable()
export class UnsplashService {
  private readonly logger = new Logger(UnsplashService.name);
  private readonly apiUrl = 'https://api.unsplash.com';
  private readonly accessKey: string;

  constructor(private readonly configService: AppConfigService) {
    this.accessKey = this.configService.get('UNSPLASH_ACCESS_KEY');
  }

  async search(
    query: string,
    page: number = 1,
    perPage: number = 10,
  ): Promise<UnsplashSearchResponseDto> {
    try {
      const url = new URL(`${this.apiUrl}/search/photos`);
      url.searchParams.append('query', query);
      url.searchParams.append('page', page.toString());
      url.searchParams.append('per_page', perPage.toString());

      this.logger.log(
        `Searching Unsplash for "${query}" (page: ${page}, perPage: ${perPage})`,
      );

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          Authorization: `Client-ID ${this.accessKey}`,
          'Accept-Version': 'v1',
        },
      });

      if (!response.ok) {
        await this.handleApiError(response);
      }

      const data: UnsplashSearchResponseDto = await response.json();

      this.logger.log(
        `Unsplash search successful: ${data.total} total results found`,
      );

      return data;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(`Unsplash API error: ${error.message}`, error.stack);
      throw new HttpException(
        'Failed to search images from Unsplash',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  private async handleApiError(response: Response): Promise<never> {
    const statusCode = response.status;
    let errorMessage = 'Unsplash API request failed';

    try {
      const errorData = await response.json();
      errorMessage = errorData.errors?.[0] || errorData.message || errorMessage;
    } catch {
      errorMessage = response.statusText || errorMessage;
    }

    this.logger.error(`Unsplash API error (${statusCode}): ${errorMessage}`);

    if (statusCode === 429) {
      const retryAfter = response.headers.get('X-RateLimit-Reset');
      const resetTime = retryAfter
        ? new Date(parseInt(retryAfter) * 1000).toISOString()
        : 'unknown';

      throw new HttpException(
        `Unsplash API rate limit exceeded. Try again after ${resetTime}`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Handle unauthorized
    if (statusCode === 401 || statusCode === 403) {
      throw new HttpException(
        'Invalid Unsplash API credentials',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Handle other errors
    throw new HttpException(
      errorMessage,
      statusCode >= 500 ? HttpStatus.BAD_GATEWAY : HttpStatus.BAD_REQUEST,
    );
  }
}
