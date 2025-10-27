import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { S3Service } from './services/s3.service';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { File } from './entities/file.entity';

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([File])],
  controllers: [FilesController],
  providers: [S3Service, FilesService],
  exports: [S3Service, FilesService],
})
export class FilesModule {}
