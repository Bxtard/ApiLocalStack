import { ApiProperty } from '@nestjs/swagger';

export class PublicUrlResponseDto {
  @ApiProperty({
    example: 'https://s3.amazonaws.com/bucket/file?signature=...',
    description: 'Pre-signed URL for temporary file access',
  })
  url: string;

  @ApiProperty({
    example: 3600,
    description: 'Expiration time in seconds',
  })
  expiresIn: number;
}
