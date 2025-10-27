#!/bin/bash

echo "Setting up test environment..."

# Create test database
echo "Creating test database..."
PGPASSWORD=postgres psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS filemanagement_test;" 2>/dev/null || true
PGPASSWORD=postgres psql -h localhost -U postgres -c "CREATE DATABASE filemanagement_test;"

# Verify S3 bucket exists in Localstack
echo "Verifying S3 test bucket..."
aws --endpoint-url=http://localhost:4566 s3 ls s3://testing-bucket 2>/dev/null || \
aws --endpoint-url=http://localhost:4566 s3 mb s3://testing-bucket

echo "Test environment setup complete!"
