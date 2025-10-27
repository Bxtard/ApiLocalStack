# Integration Tests

This directory contains end-to-end integration tests for the File Management API.

## Test Files

- `auth.e2e-spec.ts` - Complete authentication flow tests (register → login → access protected routes → password reset)
- `files.e2e-spec.ts` - File management flow tests (upload → download → rename → public URL generation)
- `images.e2e-spec.ts` - Image search and import flow tests (search → import → download)

## Prerequisites

Before running integration tests, ensure the following services are running:

1. **PostgreSQL** - Running on `localhost:5432`
2. **Localstack S3** - Running on `localhost:4566`

You can start these services using Docker Compose:

```bash
docker-compose up -d postgres localstack
```

## Setup

### 1. Create Test Database

The integration tests use a separate test database (`filemanagement_test`) to avoid interfering with development data.

**Option A: Using npm script (recommended)**
```bash
npm run test:e2e:setup
```

**Option B: Using PowerShell (Windows)**
```powershell
.\scripts\setup-test-env.ps1
```

**Option C: Using Bash (Linux/Mac)**
```bash
chmod +x scripts/setup-test-env.sh
./scripts/setup-test-env.sh
```

**Option D: Manual setup**
```bash
psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS filemanagement_test;"
psql -h localhost -U postgres -c "CREATE DATABASE filemanagement_test;"
```

### 2. Verify S3 Bucket

The tests use the `testing-bucket` in Localstack. This should be created automatically by the setup script, but you can verify:

```bash
aws --endpoint-url=http://localhost:4566 s3 ls
```

If the bucket doesn't exist, create it:

```bash
aws --endpoint-url=http://localhost:4566 s3 mb s3://testing-bucket
```

## Running Tests

### Run All Integration Tests

```bash
npm run test:e2e
```

### Run Specific Test Suite

```bash
# Authentication tests only
npm run test:e2e -- auth.e2e-spec.ts

# File management tests only
npm run test:e2e -- files.e2e-spec.ts

# Image tests only
npm run test:e2e -- images.e2e-spec.ts
```

### Run with Verbose Output

```bash
npm run test:e2e -- --verbose
```

## Test Coverage

### Authentication Flow Tests
- User registration with validation
- Duplicate email prevention
- User login with JWT generation
- Invalid credential handling
- Protected route access with JWT
- Token validation
- Password reset request
- Password reset with token
- Token expiration handling

### File Management Flow Tests
- File upload (text and image files)
- File download with streaming
- File ownership verification
- File renaming
- Public URL generation with pre-signed URLs
- Cross-user access prevention
- Authentication requirements

### Image Search and Import Flow Tests
- Unsplash image search with pagination
- Image import from external URLs
- Custom filename support
- Direct streaming to S3
- Downloaded imported images
- Public URL generation for imported images
- Complete workflow: search → import → download

## Test Database

The tests use a separate database (`filemanagement_test`) that is:
- Automatically created by the setup script
- Cleaned up after each test suite (users and files tables)
- Isolated from development data

## Environment Variables

Tests use `.env.test` file with the following key differences from `.env`:
- `NODE_ENV=test`
- `DB_DATABASE=filemanagement_test`
- `JWT_SECRET=test-secret-key-for-integration-tests`

## Troubleshooting

### Database Connection Errors

If you see database connection errors:
1. Ensure PostgreSQL is running: `docker-compose ps`
2. Verify credentials in `.env.test`
3. Run the setup script again: `npm run test:e2e:setup`

### S3 Connection Errors

If you see S3/Localstack errors:
1. Ensure Localstack is running: `docker-compose ps`
2. Verify the bucket exists: `aws --endpoint-url=http://localhost:4566 s3 ls`
3. Check Localstack logs: `docker-compose logs localstack`

### Test Timeouts

If tests timeout:
1. Increase timeout in `test/jest-e2e.json` (currently 30 seconds)
2. Check if services are responding slowly
3. Verify network connectivity to external services (Unsplash API)

### Unsplash API Rate Limiting

The image tests use placeholder images (`via.placeholder.com`) for import tests to avoid rate limiting. The search tests use the real Unsplash API, which may be rate-limited if you don't have a valid API key.

To use real Unsplash images:
1. Get an API key from https://unsplash.com/developers
2. Update `UNSPLASH_ACCESS_KEY` in `.env.test`

## CI/CD Integration

For CI/CD pipelines, ensure:
1. PostgreSQL and Localstack services are available
2. Run setup script before tests: `npm run test:e2e:setup`
3. Set appropriate environment variables
4. Consider using Docker Compose for service orchestration

Example GitHub Actions workflow:

```yaml
- name: Start services
  run: docker-compose up -d postgres localstack

- name: Setup test database
  run: npm run test:e2e:setup

- name: Run integration tests
  run: npm run test:e2e
```

## Notes

- Tests run sequentially to avoid database conflicts
- Each test suite creates its own test users
- File uploads are tested with real S3 operations
- Tests clean up after themselves (delete test data)
- Authentication tokens are generated fresh for each test suite
