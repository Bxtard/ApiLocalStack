import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';

describe('Image Search and Import Flow (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let accessToken: string;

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
      email: `imagetest-${Date.now()}@example.com`,
      password: 'TestPassword123!',
      name: 'Image Test User',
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

  describe('Complete Image Search and Import Flow', () => {
    let imageUrl: string;

    it('should search for images from Unsplash', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/images/search')
        .query({ query: 'nature', page: 1, perPage: 10 })
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('totalPages');
      expect(response.body).toHaveProperty('results');
      expect(Array.isArray(response.body.results)).toBe(true);

      if (response.body.results.length > 0) {
        const firstImage = response.body.results[0];
        expect(firstImage).toHaveProperty('id');
        expect(firstImage).toHaveProperty('urls');
        expect(firstImage.urls).toHaveProperty('regular');
        
        // Store URL for import test
        imageUrl = firstImage.urls.regular;
      }
    });

    it('should not search without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/images/search')
        .query({ query: 'nature' })
        .expect(401);
    });

    it('should not search without query parameter', async () => {
      await request(app.getHttpServer())
        .get('/api/images/search')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('should search with pagination parameters', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/images/search')
        .query({ query: 'ocean', page: 2, perPage: 5 })
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('results');
      expect(response.body.results.length).toBeLessThanOrEqual(5);
    });

    it('should import image from external URL', async () => {
      // Use a reliable test image URL
      const testImageUrl = 'https://via.placeholder.com/150';

      const response = await request(app.getHttpServer())
        .post('/api/images/import')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ imageUrl: testImageUrl })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('filename');
      expect(response.body).toHaveProperty('s3Key');
      expect(response.body).toHaveProperty('size');
      expect(response.body.size).toBeGreaterThan(0);

      // Verify the file was stored in database
      const files = await dataSource.query(
        'SELECT * FROM files WHERE id = $1',
        [response.body.id],
      );
      expect(files.length).toBe(1);
      expect(files[0].filename).toBe(response.body.filename);
    });

    it('should import image with custom filename', async () => {
      const testImageUrl = 'https://via.placeholder.com/200';
      const customFilename = 'my-custom-image.png';

      const response = await request(app.getHttpServer())
        .post('/api/images/import')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ 
          imageUrl: testImageUrl,
          filename: customFilename,
        })
        .expect(201);

      expect(response.body.filename).toBe(customFilename);
    });

    it('should not import image without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/images/import')
        .send({ imageUrl: 'https://via.placeholder.com/150' })
        .expect(401);
    });

    it('should not import image with invalid URL', async () => {
      await request(app.getHttpServer())
        .post('/api/images/import')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ imageUrl: 'not-a-valid-url' })
        .expect(400);
    });

    it('should not import image from non-existent URL', async () => {
      await request(app.getHttpServer())
        .post('/api/images/import')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ imageUrl: 'https://example.com/non-existent-image.jpg' })
        .expect(500);
    });

    it('should download imported image', async () => {
      // Import an image first
      const testImageUrl = 'https://via.placeholder.com/100';

      const importResponse = await request(app.getHttpServer())
        .post('/api/images/import')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ imageUrl: testImageUrl })
        .expect(201);

      const fileId = importResponse.body.id;

      // Download the imported image
      const downloadResponse = await request(app.getHttpServer())
        .get(`/api/files/${fileId}/download`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(downloadResponse.headers['content-type']).toContain('image');
      expect(downloadResponse.body.length).toBeGreaterThan(0);
    });

    it('should generate public URL for imported image', async () => {
      // Import an image first
      const testImageUrl = 'https://via.placeholder.com/120';

      const importResponse = await request(app.getHttpServer())
        .post('/api/images/import')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ imageUrl: testImageUrl })
        .expect(201);

      const fileId = importResponse.body.id;

      // Generate public URL
      const urlResponse = await request(app.getHttpServer())
        .get(`/api/files/${fileId}/public-url`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(urlResponse.body).toHaveProperty('url');
      expect(urlResponse.body.url).toContain('localhost:4566');
      expect(urlResponse.body.url).toContain('testing-bucket');
    });

    it('should complete full workflow: search → import → download', async () => {
      // Step 1: Search for images
      const searchResponse = await request(app.getHttpServer())
        .get('/api/images/search')
        .query({ query: 'technology', page: 1, perPage: 5 })
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(searchResponse.body.results.length).toBeGreaterThan(0);

      // Step 2: Import first image (use placeholder as Unsplash might be rate limited)
      const testImageUrl = 'https://via.placeholder.com/300';

      const importResponse = await request(app.getHttpServer())
        .post('/api/images/import')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ imageUrl: testImageUrl })
        .expect(201);

      const fileId = importResponse.body.id;
      expect(fileId).toBeDefined();

      // Step 3: Download the imported image
      const downloadResponse = await request(app.getHttpServer())
        .get(`/api/files/${fileId}/download`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(downloadResponse.body.length).toBeGreaterThan(0);

      // Step 4: Verify file metadata
      const files = await dataSource.query(
        'SELECT * FROM files WHERE id = $1',
        [fileId],
      );
      expect(files.length).toBe(1);
      expect(files[0].s3_key).toContain('users/');
    });
  });
});
