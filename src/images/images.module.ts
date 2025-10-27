import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ImagesController } from './images.controller';
import { ImagesService } from './images.service';
import { UnsplashService } from './services/unsplash.service';
import { HttpStreamService } from './services/http-stream.service';
import { FilesModule } from '../files/files.module';
import { File } from '../files/entities/file.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([File]),
    FilesModule,
  ],
  controllers: [ImagesController],
  providers: [ImagesService, UnsplashService, HttpStreamService],
  exports: [ImagesService, UnsplashService],
})
export class ImagesModule {}
