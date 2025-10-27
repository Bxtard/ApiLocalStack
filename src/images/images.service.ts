import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnsplashService } from './services/unsplash.service';
import { HttpStreamService } from './services/http-stream.service';
import { S3Service } from '../files/services/s3.service';
import { File } from '../files/entities/file.entity';
import { ImageSearchResponseDto } from './dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ImagesService {
  private readonly logger = new Logger(ImagesService.name);

  constructor(
    private readonly unsplashService: UnsplashService,
    private readonly httpStreamService: HttpStreamService,
    private readonly s3Service: S3Service,
    @InjectRepository(File)
    private readonly fileRepository: Repository<File>,
  ) {}

  async searchImages(
    query: string,
    page: number = 1,
    perPage: number = 10,
  ): Promise<ImageSearchResponseDto> {
    this.logger.log(
      `Searching images: query="${query}", page=${page}, perPage=${perPage}`,
    );

    const response = await this.unsplashService.search(query, page, perPage);

    const searchResponse: ImageSearchResponseDto = {
      total: response.total,
      totalPages: response.total_pages,
      results: response.results,
    };

    this.logger.log(`Search completed: ${searchResponse.total} total results`);

    return searchResponse;
  }

  async importImage(
    imageUrl: string,
    userId: string,
    filename?: string,
  ): Promise<File> {
    try {
      this.logger.log(`Importing image from URL: ${imageUrl}`);

      const { buffer, contentType } =
        await this.httpStreamService.streamToBuffer(imageUrl);

      const finalFilename = filename || this.generateFilenameFromUrl(imageUrl);

      const timestamp = Date.now();
      const uuid = uuidv4();
      const s3Key = `users/${userId}/${timestamp}-${uuid}-${finalFilename}`;

      this.logger.log(`Uploading imported image to S3 with key: ${s3Key}`);

      await this.s3Service.uploadFile(s3Key, buffer, contentType);

      const fileEntity = this.fileRepository.create({
        filename: finalFilename,
        originalName: finalFilename,
        s3Key,
        mimeType: contentType,
        size: buffer.length,
        userId,
      });

      const savedFile = await this.fileRepository.save(fileEntity);
      this.logger.log(`Image imported successfully: ${savedFile.id}`);

      return savedFile;
    } catch (error) {
      this.logger.error(`Failed to import image: ${error.message}`);
      throw error;
    }
  }

  private generateFilenameFromUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname;
      const segments = pathname.split('/');
      const lastSegment = segments[segments.length - 1];

      if (lastSegment && lastSegment.includes('.')) {
        return lastSegment;
      }

      return `imported-image-${Date.now()}.jpg`;
    } catch {
      return `imported-image-${Date.now()}.jpg`;
    }
  }
}
