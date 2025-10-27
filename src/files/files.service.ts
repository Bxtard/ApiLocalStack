import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { File } from './entities/file.entity';
import { S3Service } from './services/s3.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    @InjectRepository(File)
    private readonly fileRepository: Repository<File>,
    private readonly s3Service: S3Service,
  ) {}

  async uploadFile(
    file: Express.Multer.File,
    userId: string,
  ): Promise<File> {
    try {
      const timestamp = Date.now();
      const uuid = uuidv4();
      const s3Key = `users/${userId}/${timestamp}-${uuid}-${file.originalname}`;

      this.logger.log(`Uploading file to S3 with key: ${s3Key}`);

      await this.s3Service.uploadFile(s3Key, file.buffer, file.mimetype);

      const fileEntity = this.fileRepository.create({
        filename: file.originalname,
        originalName: file.originalname,
        s3Key,
        mimeType: file.mimetype,
        size: file.size,
        userId,
      });

      const savedFile = await this.fileRepository.save(fileEntity);
      this.logger.log(`File metadata saved to database: ${savedFile.id}`);

      return savedFile;
    } catch (error) {
      this.logger.error(`Failed to upload file: ${error.message}`, error.stack);
      throw error;
    }
  }

  async downloadFile(
    fileId: string,
    userId: string,
  ): Promise<{ buffer: Buffer; file: File }> {
    const file = await this.verifyFileOwnership(fileId, userId);

    try {
      this.logger.log(`Downloading file from S3: ${file.s3Key}`);
      const buffer = await this.s3Service.downloadFile(file.s3Key);

      return { buffer, file };
    } catch (error) {
      this.logger.error(`Failed to download file: ${error.message}`, error.stack);
      throw error;
    }
  }

  async renameFile(
    fileId: string,
    newFilename: string,
    userId: string,
  ): Promise<File> {
    const file = await this.verifyFileOwnership(fileId, userId);

    try {
      this.logger.log(`Renaming file ${fileId} to: ${newFilename}`);

      file.filename = newFilename;
      const updatedFile = await this.fileRepository.save(file);

      this.logger.log(`File renamed successfully: ${fileId}`);
      return updatedFile;
    } catch (error) {
      this.logger.error(`Failed to rename file: ${error.message}`, error.stack);
      throw error;
    }
  }

  async generatePublicUrl(
    fileId: string,
    userId: string,
    expiresIn?: number,
  ): Promise<{ url: string; expiresIn: number }> {
    const file = await this.verifyFileOwnership(fileId, userId);

    try {
      this.logger.log(`Generating public URL for file: ${fileId}`);

      const url = await this.s3Service.getSignedUrl(file.s3Key, expiresIn);
      const expiration = expiresIn || 3600;

      this.logger.log(`Public URL generated for file: ${fileId}`);
      return { url, expiresIn: expiration };
    } catch (error) {
      this.logger.error(`Failed to generate public URL: ${error.message}`, error.stack);
      throw error;
    }
  }

  async verifyFileOwnership(fileId: string, userId: string): Promise<File> {
    const file = await this.fileRepository.findOne({
      where: { id: fileId },
    });

    if (!file) {
      throw new NotFoundException(`File with ID ${fileId} not found`);
    }

    if (file.userId !== userId) {
      throw new ForbiddenException('You do not have permission to access this file');
    }

    return file;
  }
}
