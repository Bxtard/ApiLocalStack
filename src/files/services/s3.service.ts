import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Readable } from 'stream';

@Injectable()
export class S3Service implements OnModuleInit {
  private readonly logger = new Logger(S3Service.name);
  private s3Client: S3Client;
  private readonly bucket: string;
  private readonly signedUrlExpiration: number;

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>(
      'AWS_ENDPOINT',
      'http://localhost:4566',
    );
    const region = this.configService.get<string>('AWS_REGION', 'us-east-1');
    const accessKeyId = this.configService.get<string>(
      'AWS_ACCESS_KEY_ID',
      'test',
    );
    const secretAccessKey = this.configService.get<string>(
      'AWS_SECRET_ACCESS_KEY',
      'test',
    );

    this.bucket = this.configService.get<string>(
      'S3_BUCKET',
      'testing-bucket',
    );
    this.signedUrlExpiration = this.configService.get<number>(
      'SIGNED_URL_EXPIRATION',
      3600,
    );

    this.s3Client = new S3Client({
      endpoint,
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
      forcePathStyle: true,
    });

    this.logger.log(
      `S3 client initialized with endpoint: ${endpoint}, bucket: ${this.bucket}`,
    );
  }

  async onModuleInit() {
    await this.ensureBucketExists();
  }

  async uploadFile(
    key: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<void> {
    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      });

      await this.s3Client.send(command);
      this.logger.log(`File uploaded successfully: ${key}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to upload file to S3: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new Error(`Failed to upload file to S3: ${errorMessage}`);
    }
  }

  async downloadFile(key: string): Promise<Buffer> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const response = await this.s3Client.send(command);
      const stream = response.Body as Readable;

      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(Buffer.from(chunk));
      }

      const buffer = Buffer.concat(chunks);
      this.logger.log(`File downloaded successfully: ${key}`);
      return buffer;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to download file from S3: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new Error(`Failed to download file from S3: ${errorMessage}`);
    }
  }

  async getSignedUrl(key: string, expiresIn?: number): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const url = await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresIn || this.signedUrlExpiration,
      });

      this.logger.log(`Generated signed URL for: ${key}`);
      return url;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to generate signed URL: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new Error(`Failed to generate signed URL: ${errorMessage}`);
    }
  }

  async ensureBucketExists(): Promise<void> {
    try {
      const command = new HeadBucketCommand({
        Bucket: this.bucket,
      });

      this.logger.log(`Bucket '${this.bucket}' exists and is accessible`);
    } catch (error) {
      const isNotFoundError =
        (error as { name?: string }).name === 'NotFound' ||
        (error as { $metadata?: { httpStatusCode?: number } }).$metadata
          ?.httpStatusCode === 404;

      const isConnectionError =
        (error as { code?: string }).code === 'ECONNREFUSED' ||
        (error as { name?: string }).name === 'AggregateError';

      if (isNotFoundError) {
        this.logger.warn(
          `Bucket '${this.bucket}' does not exist, attempting to create...`,
        );
        try {
          await this.createBucket();
        } catch (createError) {
          const createErrorMessage =
            createError instanceof Error
              ? createError.message
              : 'Unknown error';
          this.logger.error(
            `Failed to create bucket: ${createErrorMessage}. S3 functionality will be unavailable.`,
          );
        }
      } else if (isConnectionError) {
        const errorMessage =
          error instanceof Error ? error.message : 'Connection refused';
        this.logger.warn(
          `S3 service is not available: ${errorMessage}. S3 functionality will be unavailable. Make sure Docker and LocalStack are running.`,
        );
      } else {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(
          `Failed to check bucket existence: ${errorMessage}. S3 functionality may be unavailable.`,
        );
      }
    }
  }

  private async createBucket(): Promise<void> {
    try {
      const command = new CreateBucketCommand({
        Bucket: this.bucket,
      });

      await this.s3Client.send(command);
      this.logger.log(`Bucket '${this.bucket}' created successfully`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to create bucket: ${errorMessage}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new Error(`Failed to create bucket: ${errorMessage}`);
    }
  }
}

