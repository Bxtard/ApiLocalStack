import { IsUrl, IsString, IsOptional } from 'class-validator';

export class ImportImageDto {
  @IsUrl()
  imageUrl: string;

  @IsString()
  @IsOptional()
  filename?: string;
}
