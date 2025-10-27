import { Test, TestingModule } from '@nestjs/testing';
import { HttpException, HttpStatus } from '@nestjs/common';
import { UnsplashService } from './unsplash.service';
import { AppConfigService } from '../../common/services/app-config.service';

global.fetch = jest.fn();

describe('UnsplashService', () => {
  let service: UnsplashService;
  let configService: AppConfigService;

  const mockConfigService = {
    get: jest.fn(),
  };

  beforeEach(async () => {
    mockConfigService.get.mockReturnValue('test-access-key');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnsplashService,
        {
          provide: AppConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<UnsplashService>(UnsplashService);
    configService = module.get<AppConfigService>(AppConfigService);

    jest.clearAllMocks();
  });

  describe('search', () => {
    const mockResponse = {
      total: 100,
      total_pages: 10,
      results: [
        {
          id: 'photo-1',
          description: 'Test photo',
          urls: {
            raw: 'https://example.com/raw',
            full: 'https://example.com/full',
            regular: 'https://example.com/regular',
            small: 'https://example.com/small',
            thumb: 'https://example.com/thumb',
          },
          user: {
            name: 'Test User',
            username: 'testuser',
          },
        },
      ],
    };

    it('should successfully search for images', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await service.search('nature', 1, 10);

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('https://api.unsplash.com/search/photos'),
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Client-ID test-access-key',
          }),
        }),
      );
      expect(result).toEqual(mockResponse);
    });

    it('should include query parameters in request', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      await service.search('mountains', 2, 20);

      const callUrl = (global.fetch as jest.Mock).mock.calls[0][0];
      expect(callUrl).toContain('query=mountains');
      expect(callUrl).toContain('page=2');
      expect(callUrl).toContain('per_page=20');
    });

    it('should handle rate limiting errors', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 429,
        headers: {
          get: jest.fn().mockReturnValue('1234567890'),
        },
        json: async () => ({ errors: ['Rate limit exceeded'] }),
      });

      await expect(service.search('nature', 1, 10)).rejects.toThrow(
        HttpException,
      );
    });

    it('should handle unauthorized errors', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 401,
        headers: {
          get: jest.fn(),
        },
        json: async () => ({ errors: ['Unauthorized'] }),
      });

      await expect(service.search('nature', 1, 10)).rejects.toThrow(
        HttpException,
      );
    });

    it('should handle network errors', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(
        new Error('Network error'),
      );

      await expect(service.search('nature', 1, 10)).rejects.toThrow(
        HttpException,
      );
    });
  });
});
