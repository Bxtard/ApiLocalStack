import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';

@Injectable()
export class HttpStreamService {
  private readonly logger = new Logger(HttpStreamService.name);

  async streamToBuffer(url: string): Promise<{ buffer: Buffer; contentType: string }> {
    try {
      this.logger.log(`Streaming image from URL: ${url}`);

      const response = await fetch(url);

      if (!response.ok) {
        throw new HttpException(
          `Failed to fetch image: ${response.statusText}`,
          HttpStatus.BAD_REQUEST,
        );
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';

      // Validate that it's an image
      if (!contentType.startsWith('image/')) {
        throw new HttpException(
          'URL does not point to an image',
          HttpStatus.BAD_REQUEST
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      this.logger.log(`Image streamed successfully: ${buffer.length} bytes, type: ${contentType}`);

      return { buffer, contentType };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(`Failed to stream image: ${error.message}`, error.stack);
      throw new HttpException(
        'Failed to download image from URL',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
