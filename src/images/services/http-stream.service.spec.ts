import { Test, TestingModule } from '@nestjs/testing';
import { HttpException, HttpStatus } from '@nestjs/common';
import { HttpStreamService } from './http-stream.service';

global.fetch = jest.fn();

describe('HttpStreamService', () => {
  let service: HttpStreamService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [HttpStreamService],
    }).compile();

    service = module.get<HttpStreamService>(HttpStreamService);

    jest.clearAllMocks();
  });

  describe('streamToBuffer', () => {
    const imageUrl = 'https://example.com/image.jpg';
    const mockImageData = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

    it('should successfully stream image to buffer', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        headers: {
          get: jest.fn().mockReturnValue('image/jpeg'),
        },
        arrayBuffer: async () => mockImageData.buffer,
      });

      const result = await service.streamToBuffer(imageUrl);

      expect(global.fetch).toHaveBeenCalledWith(imageUrl);
      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.contentType).toBe('image/jpeg');
      expect(result.buffer.length).toBe(mockImageData.length);
    });

    it('should throw error if response is not ok', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        statusText: 'Not Found',
      });

      await expect(service.streamToBuffer(imageUrl)).rejects.toThrow(
        HttpException,
      );
    });

    it('should throw error if content type is not an image', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        headers: {
          get: jest.fn().mockReturnValue('text/html'),
        },
        arrayBuffer: async () => mockImageData.buffer,
      });

      await expect(service.streamToBuffer(imageUrl)).rejects.toThrow(
        HttpException,
      );
    });

    it('should use default content type if header is missing', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        headers: {
          get: jest.fn().mockReturnValue(null),
        },
        arrayBuffer: async () => mockImageData.buffer,
      });

      await expect(service.streamToBuffer(imageUrl)).rejects.toThrow(
        HttpException,
      );
    });

    it('should handle network errors', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(
        new Error('Network error'),
      );

      await expect(service.streamToBuffer(imageUrl)).rejects.toThrow(
        HttpException,
      );
    });
  });
});
