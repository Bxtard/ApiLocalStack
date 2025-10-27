import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class RenameFileDto {
  @ApiProperty({
    example: 'new-filename.pdf',
    description: 'The new filename for the file',
  })
  @IsString()
  @MinLength(1)
  filename: string;
}
