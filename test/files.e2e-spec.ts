import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';

describe('File Management Flow (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let accessToken: string;
  let fileId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    
    // Apply same configuration as main.ts
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();

    dataSource = moduleFixture.get<DataSource>(DataSource);

    // Create a test user and get token
    const testUser = {
      email: `filetest-${Date.now()}@example.com`,
      password: 'TestPassword123!',
      name: 'File Test User',
    };

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send(testUser);

    const loginResponse = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: testUser.email,
        password: testUser.password,
      });

    accessToken = loginResponse.body.accessToken;
  });

  afterAll(async () => {
    // Clean up test data
    if (dataSource) {
      await dataSource.query('DELETE FROM files');
      await dataSource.query('DELETE FROM users');
    }
    await app.close();
  });

  describe('Complete File Upload and Download Flow', () => {
    it('should upload a text file', async () => {
      const fileContent = 'This is a test file content for integration testing';
      const fileName = 'test-document.txt';

      const response = await request(app.getHttpServer())
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('file', Buffer.from(fileContent), fileName)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.filename).toBe(fileName);
      expect(response.body.originalName).toBe(fileName);
      expect(response.body.mimeType).toBe('text/plain');
      expect(response.body.size).toBe(fileContent.length);
      expect(response.body).toHaveProperty('createdAt');

      fileId = response.body.id;
    });

    it('should upload an image file', async () => {
      // Create a minimal valid PNG file (1x1 pixel)
      const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
        0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
        0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
        0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
        0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
        0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
        0x42, 0x60, 0x82,
      ]);

      const response = await request(app.getHttpServer())
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('file', pngBuffer, 'test-image.png')
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.filename).toBe('test-image.png');
      expect(response.body.mimeType).toBe('image/png');
    });

    it('should not upload file without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/files/upload')
        .attach('file', Buffer.from('test'), 'test.txt')
        .expect(401);
    });

    it('should download the uploaded file', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/files/${fileId}/download`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.headers['content-type']).toBe('text/plain');
      expect(response.text).toBe('This is a test file content for integration testing');
    });

    it('should not download file without authentication', async () => {
      await request(app.getHttpServer())
        .get(`/api/files/${fileId}/download`)
        .expect(401);
    });

    it('should not download non-existent file', async () => {
      await request(app.getHttpServer())
        .get('/api/files/00000000-0000-0000-0000-000000000000/download')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });

    it('should rename the file', async () => {
      const newFilename = 'renamed-document.txt';

      const response = await request(app.getHttpServer())
        .patch(`/api/files/${fileId}/rename`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ filename: newFilename })
        .expect(200);

      expect(response.body.filename).toBe(newFilename);
      expect(response.body.id).toBe(fileId);
    });

    it('should not rename file with invalid filename', async () => {
      await request(app.getHttpServer())
        .patch(`/api/files/${fileId}/rename`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ filename: '' })
        .expect(400);
    });

    it('should not rename file without authentication', async () => {
      await request(app.getHttpServer())
        .patch(`/api/files/${fileId}/rename`)
        .send({ filename: 'new-name.txt' })
        .expect(401);
    });

    it('should generate public URL for the file', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/files/${fileId}/public-url`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('url');
      expect(response.body).toHaveProperty('expiresIn');
      expect(typeof response.body.url).toBe('string');
      expect(response.body.url).toContain('localhost:4566');
      expect(response.body.url).toContain('testing-bucket');
    });

    it('should not generate public URL without authentication', async () => {
      await request(app.getHttpServer())
        .get(`/api/files/${fileId}/public-url`)
        .expect(401);
    });

    it('should not generate public URL for non-existent file', async () => {
      await request(app.getHttpServer())
        .get('/api/files/00000000-0000-0000-0000-000000000000/public-url')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);
    });

    it('should not allow user to access another users file', async () => {
      // Create another user
      const anotherUser = {
        email: `another-${Date.now()}@example.com`,
        password: 'TestPassword123!',
        name: 'Another User',
      };

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(anotherUser);

      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: anotherUser.email,
          password: anotherUser.password,
        });

      const anotherToken = loginResponse.body.accessToken;

      // Try to download first user's file
      await request(app.getHttpServer())
        .get(`/api/files/${fileId}/download`)
        .set('Authorization', `Bearer ${anotherToken}`)
        .expect(403);

      // Try to rename first user's file
      await request(app.getHttpServer())
        .patch(`/api/files/${fileId}/rename`)
        .set('Authorization', `Bearer ${anotherToken}`)
        .send({ filename: 'hacked.txt' })
        .expect(403);

      // Try to get public URL for first user's file
      await request(app.getHttpServer())
        .get(`/api/files/${fileId}/public-url`)
        .set('Authorization', `Bearer ${anotherToken}`)
        .expect(403);
    });
  });
});
