import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AppConfigService {
  constructor(private configService: ConfigService) {
    this.validateConfig();
  }

  get(key: string): string {
    const value = this.configService.get<string>(key);
    if (value === undefined) {
      throw new Error(`Configuration key "${key}" is not defined`);
    }
    return value;
  }

  getNumber(key: string): number {
    const value = this.configService.get<number>(key);
    if (value === undefined) {
      throw new Error(`Configuration key "${key}" is not defined`);
    }
    return value;
  }

  getOptional(key: string, defaultValue?: string): string | undefined {
    return this.configService.get<string>(key) ?? defaultValue;
  }

  validateConfig(): void {
    const requiredVars = [
      'NODE_ENV',
      'PORT',
      'API_PREFIX',
      'DB_HOST',
      'DB_PORT',
      'DB_USERNAME',
      'DB_PASSWORD',
      'DB_DATABASE',
      'JWT_SECRET',
      'JWT_EXPIRATION',
      'AWS_ENDPOINT',
      'AWS_REGION',
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
      'S3_BUCKET',
      'MAX_FILE_SIZE',
      'SIGNED_URL_EXPIRATION',
    ];

    const missingVars: string[] = [];

    for (const varName of requiredVars) {
      const value = this.configService.get(varName);
      if (value === undefined || value === null || value === '') {
        missingVars.push(varName);
      }
    }

    if (missingVars.length > 0) {
      throw new Error(
        `Missing required environment variables: ${missingVars.join(', ')}`,
      );
    }
  }
}
