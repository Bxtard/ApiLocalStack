# PowerShell script to set up test environment

Write-Host "Setting up test environment..." -ForegroundColor Green

# Create test database
Write-Host "Creating test database..." -ForegroundColor Yellow
$env:PGPASSWORD = "postgres"
& psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS filemanagement_test;" 2>$null
& psql -h localhost -U postgres -c "CREATE DATABASE filemanagement_test;"

# Verify S3 bucket exists in Localstack
Write-Host "Verifying S3 test bucket..." -ForegroundColor Yellow
$bucketExists = & aws --endpoint-url=http://localhost:4566 s3 ls s3://testing-bucket 2>$null
if (-not $bucketExists) {
    & aws --endpoint-url=http://localhost:4566 s3 mb s3://testing-bucket
}

Write-Host "Test environment setup complete!" -ForegroundColor Green
