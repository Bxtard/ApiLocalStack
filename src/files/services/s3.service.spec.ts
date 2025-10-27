import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3Service } from './s3.service';
import { Readable } from 'stream';

jest.mock('@aws-sdk/client-s3');
jest.mock('@aws-sdk/s3-request-presigner');

describe('S3Service', () => {
  let s3Service: S3Service;
  let configService: ConfigService;
  let mockS3Client: jest.Mocked<S3Client>;

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: any) => {
      const config = {
        AWS_ENDPOINT: 'http://localhost:4566',
        AWS_REGION: 'us-east-1',
        AWS_ACCESS_KEY_ID: 'test',
        AWS_SECRET_ACCESS_KEY: 'test',
        S3_BUCKET: 'testing-bucket',
        SIGNED_URL_EXPIRATION: 3600,
      };
      return config[key] || defaultValue;
    }),
  };

  beforeEach(async () => {
    // Reset mocks
    jest.clearAllMocks();

    // Create mock S3Client
    mockS3Client = {
      send: jest.fn() as any,
    } as any;

    (S3Client as jest.MockedClass<typeof S3Client>).mockImplementation(
      () => mockS3Client,
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        S3Service,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    s3Service = module.get<S3Service>(S3Service);
    configService = module.get<ConfigService>(ConfigService);
  });

  describe('uploadFile', () => {
    it('should successfully upload file to S3', async () => {
      const key = 'users/user-id/test-file.pdf';
      const buffer = Buffer.from('test content');
      const contentType = 'application/pdf';

      (mockS3Client.send as jest.Mock).mockResolvedValue({});

      await s3Service.uploadFile(key, buffer, contentType);

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(PutObjectCommand),
      );
    });

    it('should throw error if upload fails', async () => {
      const key = 'users/user-id/test-file.pdf';
      const buffer = Buffer.from('test content');
      const contentType = 'application/pdf';

      (mockS3Client.send as jest.Mock).mockRejectedValue(
        new Error('Upload failed'),
      );

      await expect(
        s3Service.uploadFile(key, buffer, contentType),
      ).rejects.toThrow('Failed to upload file to S3');
    });
  });

  describe('downloadFile', () => {
    it('should successfully download file from S3', async () => {
      const key = 'users/user-id/test-file.pdf';
      const mockContent = 'test file content';

      // Create a readable stream
      const mockStream = Readable.from([Buffer.from(mockContent)]);

      (mockS3Client.send as jest.Mock).mockResolvedValue({
        Body: mockStream,
      });

      const result = await s3Service.downloadFile(key);

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(GetObjectCommand),
      );
      expect(result.toString()).toBe(mockContent);
    });

    it('should throw error if download fails', async () => {
      const key = 'users/user-id/test-file.pdf';

      (mockS3Client.send as jest.Mock).mockRejectedValue(
        new Error('Download failed'),
      );

      await expect(s3Service.downloadFile(key)).rejects.toThrow(
        'Failed to download file from S3',
      );
    });
  });

  describe('getSignedUrl', () => {
    it('should generate signed URL with default expiration', async () => {
      const key = 'users/user-id/test-file.pdf';
      const mockUrl = 'https://s3.amazonaws.com/bucket/file?signature=xyz';

      (getSignedUrl as jest.Mock).mockResolvedValue(mockUrl);

      const result = await s3Service.getSignedUrl(key);

      expect(getSignedUrl).toHaveBeenCalledWith(
        mockS3Client,
        expect.any(GetObjectCommand),
        { expiresIn: 3600 },
      );
      expect(result).toBe(mockUrl);
    });

    it('should generate signed URL with custom expiration', async () => {
      const key = 'users/user-id/test-file.pdf';
      const customExpiration = 7200;
      const mockUrl = 'https://s3.amazonaws.com/bucket/file?signature=xyz';

      (getSignedUrl as jest.Mock).mockResolvedValue(mockUrl);

      const result = await s3Service.getSignedUrl(key, customExpiration);

      expect(getSignedUrl).toHaveBeenCalledWith(
        mockS3Client,
        expect.any(GetObjectCommand),
        { expiresIn: customExpiration },
      );
      expect(result).toBe(mockUrl);
    });

    it('should throw error if URL generation fails', async () => {
      const key = 'users/user-id/test-file.pdf';

      (getSignedUrl as jest.Mock).mockRejectedValue(
        new Error('URL generation failed'),
      );

      await expect(s3Service.getSignedUrl(key)).rejects.toThrow(
        'Failed to generate signed URL',
      );
    });
  });

  describe('ensureBucketExists', () => {
    it('should verify bucket exists without creating', async () => {
      (mockS3Client.send as jest.Mock).mockResolvedValue({});

      await s3Service.ensureBucketExists();

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(HeadBucketCommand),
      );
      expect(mockS3Client.send).toHaveBeenCalledTimes(1);
    });

    it('should create bucket if it does not exist', async () => {
      (mockS3Client.send as jest.Mock)
        .mockRejectedValueOnce({
          name: 'NotFound',
          $metadata: { httpStatusCode: 404 },
        })
        .mockResolvedValueOnce({});

      await s3Service.ensureBucketExists();

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(HeadBucketCommand),
      );
      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.any(CreateBucketCommand),
      );
    });
  });
});
