import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FilesService } from './files.service';
import { S3Service } from './services/s3.service';
import { File } from './entities/file.entity';

describe('FilesService', () => {
  let filesService: FilesService;
  let fileRepository: Repository<File>;
  let s3Service: S3Service;

  const mockFile: Partial<File> = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    filename: 'test-file.pdf',
    originalName: 'test-file.pdf',
    s3Key: 'users/user-id/1234567890-uuid-test-file.pdf',
    mimeType: 'application/pdf',
    size: 1024,
    userId: 'user-id',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockFileRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
  };

  const mockS3Service = {
    uploadFile: jest.fn(),
    downloadFile: jest.fn(),
    getSignedUrl: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        {
          provide: getRepositoryToken(File),
          useValue: mockFileRepository,
        },
        {
          provide: S3Service,
          useValue: mockS3Service,
        },
      ],
    }).compile();

    filesService = module.get<FilesService>(FilesService);
    fileRepository = module.get<Repository<File>>(getRepositoryToken(File));
    s3Service = module.get<S3Service>(S3Service);

    jest.clearAllMocks();
  });

  describe('uploadFile', () => {
    const mockMulterFile = {
      fieldname: 'file',
      originalname: 'test-file.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      size: 1024,
      buffer: Buffer.from('test content'),
    } as Express.Multer.File;

    const userId = 'user-id';

    it('should successfully upload file to S3 and save metadata', async () => {
      mockS3Service.uploadFile.mockResolvedValue(undefined);
      mockFileRepository.create.mockReturnValue(mockFile);
      mockFileRepository.save.mockResolvedValue(mockFile);

      const result = await filesService.uploadFile(mockMulterFile, userId);

      expect(s3Service.uploadFile).toHaveBeenCalledWith(
        expect.stringContaining(`users/${userId}/`),
        mockMulterFile.buffer,
        mockMulterFile.mimetype,
      );
      expect(fileRepository.create).toHaveBeenCalledWith({
        filename: mockMulterFile.originalname,
        originalName: mockMulterFile.originalname,
        s3Key: expect.stringContaining(`users/${userId}/`),
        mimeType: mockMulterFile.mimetype,
        size: mockMulterFile.size,
        userId,
      });
      expect(fileRepository.save).toHaveBeenCalled();
      expect(result).toEqual(mockFile);
    });

    it('should generate unique S3 key with correct format', async () => {
      mockS3Service.uploadFile.mockResolvedValue(undefined);
      mockFileRepository.create.mockReturnValue(mockFile);
      mockFileRepository.save.mockResolvedValue(mockFile);

      await filesService.uploadFile(mockMulterFile, userId);

      const s3KeyCall = mockS3Service.uploadFile.mock.calls[0][0];
      expect(s3KeyCall).toMatch(
        /^users\/user-id\/\d+-[a-f0-9-]+-test-file\.pdf$/,
      );
    });
  });

  describe('downloadFile', () => {
    const fileId = '123e4567-e89b-12d3-a456-426614174000';
    const userId = 'user-id';
    const mockBuffer = Buffer.from('file content');

    it('should successfully download file with ownership verification', async () => {
      mockFileRepository.findOne.mockResolvedValue(mockFile);
      mockS3Service.downloadFile.mockResolvedValue(mockBuffer);

      const result = await filesService.downloadFile(fileId, userId);

      expect(fileRepository.findOne).toHaveBeenCalledWith({
        where: { id: fileId },
      });
      expect(s3Service.downloadFile).toHaveBeenCalledWith(mockFile.s3Key);
      expect(result).toEqual({ buffer: mockBuffer, file: mockFile });
    });

    it('should throw NotFoundException if file does not exist', async () => {
      mockFileRepository.findOne.mockResolvedValue(null);

      await expect(filesService.downloadFile(fileId, userId)).rejects.toThrow(
        NotFoundException,
      );

      expect(s3Service.downloadFile).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user does not own the file', async () => {
      const fileOwnedByOther = { ...mockFile, userId: 'other-user-id' };
      mockFileRepository.findOne.mockResolvedValue(fileOwnedByOther);

      await expect(filesService.downloadFile(fileId, userId)).rejects.toThrow(
        ForbiddenException,
      );

      expect(s3Service.downloadFile).not.toHaveBeenCalled();
    });
  });

  describe('renameFile', () => {
    const fileId = '123e4567-e89b-12d3-a456-426614174000';
    const userId = 'user-id';
    const newFilename = 'renamed-file.pdf';

    it('should successfully rename file with ownership verification', async () => {
      const updatedFile = { ...mockFile, filename: newFilename };
      mockFileRepository.findOne.mockResolvedValue(mockFile);
      mockFileRepository.save.mockResolvedValue(updatedFile);

      const result = await filesService.renameFile(fileId, newFilename, userId);

      expect(fileRepository.findOne).toHaveBeenCalledWith({
        where: { id: fileId },
      });
      expect(fileRepository.save).toHaveBeenCalledWith({
        ...mockFile,
        filename: newFilename,
      });
      expect(result.filename).toBe(newFilename);
    });

    it('should throw NotFoundException if file does not exist', async () => {
      mockFileRepository.findOne.mockResolvedValue(null);

      await expect(
        filesService.renameFile(fileId, newFilename, userId),
      ).rejects.toThrow(NotFoundException);

      expect(fileRepository.save).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user does not own the file', async () => {
      const fileOwnedByOther = { ...mockFile, userId: 'other-user-id' };
      mockFileRepository.findOne.mockResolvedValue(fileOwnedByOther);

      await expect(
        filesService.renameFile(fileId, newFilename, userId),
      ).rejects.toThrow(ForbiddenException);

      expect(fileRepository.save).not.toHaveBeenCalled();
    });

    it('should not modify S3 object when renaming', async () => {
      const updatedFile = { ...mockFile, filename: newFilename };
      mockFileRepository.findOne.mockResolvedValue(mockFile);
      mockFileRepository.save.mockResolvedValue(updatedFile);

      await filesService.renameFile(fileId, newFilename, userId);

      // Verify S3 service was not called
      expect(s3Service.uploadFile).not.toHaveBeenCalled();
      expect(s3Service.downloadFile).not.toHaveBeenCalled();
    });
  });

  describe('generatePublicUrl', () => {
    const fileId = '123e4567-e89b-12d3-a456-426614174000';
    const userId = 'user-id';
    const mockUrl = 'https://s3.amazonaws.com/bucket/file?signature=xyz';

    it('should successfully generate public URL with ownership verification', async () => {
      mockFileRepository.findOne.mockResolvedValue(mockFile);
      mockS3Service.getSignedUrl.mockResolvedValue(mockUrl);

      const result = await filesService.generatePublicUrl(fileId, userId);

      expect(fileRepository.findOne).toHaveBeenCalledWith({
        where: { id: fileId },
      });
      expect(s3Service.getSignedUrl).toHaveBeenCalledWith(
        mockFile.s3Key,
        undefined,
      );
      expect(result).toEqual({ url: mockUrl, expiresIn: 3600 });
    });

    it('should use custom expiration time when provided', async () => {
      const customExpiration = 7200;
      mockFileRepository.findOne.mockResolvedValue(mockFile);
      mockS3Service.getSignedUrl.mockResolvedValue(mockUrl);

      const result = await filesService.generatePublicUrl(
        fileId,
        userId,
        customExpiration,
      );

      expect(s3Service.getSignedUrl).toHaveBeenCalledWith(
        mockFile.s3Key,
        customExpiration,
      );
      expect(result.expiresIn).toBe(customExpiration);
    });

    it('should throw NotFoundException if file does not exist', async () => {
      mockFileRepository.findOne.mockResolvedValue(null);

      await expect(
        filesService.generatePublicUrl(fileId, userId),
      ).rejects.toThrow(NotFoundException);

      expect(s3Service.getSignedUrl).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user does not own the file', async () => {
      const fileOwnedByOther = { ...mockFile, userId: 'other-user-id' };
      mockFileRepository.findOne.mockResolvedValue(fileOwnedByOther);

      await expect(
        filesService.generatePublicUrl(fileId, userId),
      ).rejects.toThrow(ForbiddenException);

      expect(s3Service.getSignedUrl).not.toHaveBeenCalled();
    });
  });

  describe('verifyFileOwnership', () => {
    const fileId = '123e4567-e89b-12d3-a456-426614174000';
    const userId = 'user-id';

    it('should return file if ownership is verified', async () => {
      mockFileRepository.findOne.mockResolvedValue(mockFile);

      const result = await filesService.verifyFileOwnership(fileId, userId);

      expect(fileRepository.findOne).toHaveBeenCalledWith({
        where: { id: fileId },
      });
      expect(result).toEqual(mockFile);
    });

    it('should throw NotFoundException if file does not exist', async () => {
      mockFileRepository.findOne.mockResolvedValue(null);

      await expect(
        filesService.verifyFileOwnership(fileId, userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user does not own the file', async () => {
      const fileOwnedByOther = { ...mockFile, userId: 'other-user-id' };
      mockFileRepository.findOne.mockResolvedValue(fileOwnedByOther);

      await expect(
        filesService.verifyFileOwnership(fileId, userId),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
