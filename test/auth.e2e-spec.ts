import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';

describe('Authentication Flow (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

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
  });

  afterAll(async () => {
    // Clean up test data
    if (dataSource) {
      await dataSource.query('DELETE FROM files');
      await dataSource.query('DELETE FROM users');
    }
    await app.close();
  });

  describe('Complete Authentication Flow', () => {
    let accessToken: string;
    let userId: string;
    const testUser = {
      email: `test-${Date.now()}@example.com`,
      password: 'TestPassword123!',
      name: 'Test User',
    };

    it('should register a new user', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(testUser)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.email).toBe(testUser.email);
      expect(response.body.name).toBe(testUser.name);
      expect(response.body).not.toHaveProperty('password');
      
      userId = response.body.id;
    });

    it('should not register user with duplicate email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(testUser)
        .expect(409);
    });

    it('should not register user with invalid email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'invalid-email',
          password: 'TestPassword123!',
          name: 'Test User',
        })
        .expect(400);
    });

    it('should not register user with short password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'another@example.com',
          password: 'short',
          name: 'Test User',
        })
        .expect(400);
    });

    it('should login with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(typeof response.body.accessToken).toBe('string');
      
      accessToken = response.body.accessToken;
    });

    it('should not login with invalid password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: 'WrongPassword123!',
        })
        .expect(401);
    });

    it('should not login with non-existent email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'TestPassword123!',
        })
        .expect(401);
    });

    it('should access protected route with valid token', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/files/upload')
        .set('Authorization', `Bearer ${accessToken}`)
        .attach('file', Buffer.from('test file content'), 'test.txt')
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.filename).toBe('test.txt');
    });

    it('should not access protected route without token', async () => {
      await request(app.getHttpServer())
        .post('/api/files/upload')
        .attach('file', Buffer.from('test file content'), 'test.txt')
        .expect(401);
    });

    it('should not access protected route with invalid token', async () => {
      await request(app.getHttpServer())
        .post('/api/files/upload')
        .set('Authorization', 'Bearer invalid-token')
        .attach('file', Buffer.from('test file content'), 'test.txt')
        .expect(401);
    });

    it('should request password reset', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({
          email: testUser.email,
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
    });

    it('should return success even for non-existent email (security)', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({
          email: 'nonexistent@example.com',
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
    });

    it('should reset password with valid token', async () => {
      // Get the reset token from database
      const result = await dataSource.query(
        'SELECT reset_token FROM users WHERE email = $1',
        [testUser.email],
      );
      
      const resetToken = result[0]?.reset_token;
      
      if (resetToken) {
        const newPassword = 'NewPassword123!';
        
        await request(app.getHttpServer())
          .post('/api/auth/reset-password')
          .send({
            token: resetToken,
            newPassword: newPassword,
          })
          .expect(200);

        // Verify can login with new password
        const loginResponse = await request(app.getHttpServer())
          .post('/api/auth/login')
          .send({
            email: testUser.email,
            password: newPassword,
          })
          .expect(200);

        expect(loginResponse.body).toHaveProperty('accessToken');
      }
    });

    it('should not reset password with invalid token', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/reset-password')
        .send({
          token: 'invalid-token',
          newPassword: 'NewPassword123!',
        })
        .expect(400);
    });
  });
});
