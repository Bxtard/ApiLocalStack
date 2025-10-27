import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ImagesService } from './images.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ImportImageDto, ImageSearchResponseDto } from './dto';
import { FileResponseDto } from '../files/dto';

@Controller('images')
@UseGuards(JwtAuthGuard)
export class ImagesController {
  constructor(private readonly imagesService: ImagesService) {}

  @Get('search')
  @HttpCode(HttpStatus.OK)
  async searchImages(
    @Query('query') query: string,
    @Query('page') page?: string,
    @Query('perPage') perPage?: string,
  ): Promise<ImageSearchResponseDto> {
    if (!query) {
      throw new BadRequestException('Query parameter is required');
    }

    const pageNumber = page ? parseInt(page, 10) : 1;
    const perPageNumber = perPage ? parseInt(perPage, 10) : 10;

    if (isNaN(pageNumber) || pageNumber < 1) {
      throw new BadRequestException('Page must be a positive number');
    }

    if (isNaN(perPageNumber) || perPageNumber < 1 || perPageNumber > 30) {
      throw new BadRequestException('PerPage must be between 1 and 30');
    }

    return this.imagesService.searchImages(query, pageNumber, perPageNumber);
  }

  @Post('import')
  @HttpCode(HttpStatus.CREATED)
  async importImage(
    @Body() importDto: ImportImageDto,
    @Request() req,
  ): Promise<FileResponseDto> {
    const userId = req.user.id;

    const file = await this.imagesService.importImage(
      importDto.imageUrl,
      userId,
      importDto.filename,
    );

    return {
      id: file.id,
      filename: file.filename,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      createdAt: file.createdAt,
    };
  }
}

