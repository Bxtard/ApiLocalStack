import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ImagesService } from './images.service';
import { UnsplashService } from './services/unsplash.service';
import { HttpStreamService } from './services/http-stream.service';
import { S3Service } from '../files/services/s3.service';
import { File } from '../files/entities/file.entity';
import { UnsplashSearchResponseDto } from './dto';

describe('ImagesService', () => {
  let service: ImagesService;
  let unsplashService: UnsplashService;
  let httpStreamService: HttpStreamService;
  let s3Service: S3Service;
  let fileRepository: Repository<File>;

  const mockUnsplashResponse: UnsplashSearchResponseDto = {
    total: 100,
    total_pages: 10,
    results: [
      {
        id: 'unsplash-1',
        description: 'A beautiful landscape',
        urls: {
          raw: 'https://images.unsplash.com/photo-1?raw',
          full: 'https://images.unsplash.com/photo-1?full',
          regular: 'https://images.unsplash.com/photo-1?regular',
          small: 'https://images.unsplash.com/photo-1?small',
          thumb: 'https://images.unsplash.com/photo-1?thumb',
        },
        user: {
          name: 'John Doe',
          username: 'johndoe',
        },
      },
    ],
  };

  const mockFile = {
    id: 'file-123',
    filename: 'test-image.jpg',
    originalName: 'test-image.jpg',
    s3Key: 'users/user-123/123456-uuid-test-image.jpg',
    mimeType: 'image/jpeg',
    size: 1024,
    userId: 'user-123',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as File;

  const mockUnsplashService = {
    search: jest.fn(),
  };

  const mockHttpStreamService = {
    streamToBuffer: jest.fn(),
  };

  const mockS3Service = {
    uploadFile: jest.fn(),
  };

  const mockFileRepository = {
    create: jest.fn(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImagesService,
        {
          provide: UnsplashService,
          useValue: mockUnsplashService,
        },
        {
          provide: HttpStreamService,
          useValue: mockHttpStreamService,
        },
        {
          provide: S3Service,
          useValue: mockS3Service,
        },
        {
          provide: getRepositoryToken(File),
          useValue: mockFileRepository,
        },
      ],
    }).compile();

    service = module.get<ImagesService>(ImagesService);
    unsplashService = module.get<UnsplashService>(UnsplashService);
    httpStreamService = module.get<HttpStreamService>(HttpStreamService);
    s3Service = module.get<S3Service>(S3Service);
    fileRepository = module.get<Repository<File>>(getRepositoryToken(File));

    jest.clearAllMocks();
  });

  describe('searchImages', () => {
    it('should search images and return formatted results', async () => {
      mockUnsplashService.search.mockResolvedValue(mockUnsplashResponse);

      const result = await service.searchImages('nature', 1, 10);

      expect(unsplashService.search).toHaveBeenCalledWith('nature', 1, 10);
      expect(result).toEqual({
        total: 100,
        totalPages: 10,
        results: mockUnsplashResponse.results,
      });
    });

    it('should use default pagination values', async () => {
      mockUnsplashService.search.mockResolvedValue(mockUnsplashResponse);

      await service.searchImages('nature');

      expect(unsplashService.search).toHaveBeenCalledWith('nature', 1, 10);
    });
  });

  describe('importImage', () => {
    const imageUrl = 'https://example.com/image.jpg';
    const userId = 'user-123';
    const buffer = Buffer.from('fake-image-data');
    const contentType = 'image/jpeg';

    it('should import image from URL and save to database', async () => {
      mockHttpStreamService.streamToBuffer.mockResolvedValue({
        buffer,
        contentType,
      });
      mockS3Service.uploadFile.mockResolvedValue(undefined);
      mockFileRepository.create.mockReturnValue(mockFile);
      mockFileRepository.save.mockResolvedValue(mockFile);

      const result = await service.importImage(imageUrl, userId);

      expect(httpStreamService.streamToBuffer).toHaveBeenCalledWith(imageUrl);
      expect(s3Service.uploadFile).toHaveBeenCalledWith(
        expect.stringContaining(`users/${userId}/`),
        buffer,
        contentType,
      );
      expect(fileRepository.create).toHaveBeenCalledWith({
        filename: 'image.jpg',
        originalName: 'image.jpg',
        s3Key: expect.stringContaining(`users/${userId}/`),
        mimeType: contentType,
        size: buffer.length,
        userId,
      });
      expect(fileRepository.save).toHaveBeenCalled();
      expect(result).toEqual(mockFile);
    });

    it('should use custom filename if provided', async () => {
      mockHttpStreamService.streamToBuffer.mockResolvedValue({
        buffer,
        contentType,
      });
      mockS3Service.uploadFile.mockResolvedValue(undefined);
      mockFileRepository.create.mockReturnValue(mockFile);
      mockFileRepository.save.mockResolvedValue(mockFile);

      await service.importImage(imageUrl, userId, 'custom-name.jpg');

      expect(fileRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: 'custom-name.jpg',
          originalName: 'custom-name.jpg',
        }),
      );
    });

    it('should generate filename from URL if not provided', async () => {
      mockHttpStreamService.streamToBuffer.mockResolvedValue({
        buffer,
        contentType,
      });
      mockS3Service.uploadFile.mockResolvedValue(undefined);
      mockFileRepository.create.mockReturnValue(mockFile);
      mockFileRepository.save.mockResolvedValue(mockFile);

      await service.importImage(imageUrl, userId);

      expect(fileRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: 'image.jpg',
        }),
      );
    });
  });
});
