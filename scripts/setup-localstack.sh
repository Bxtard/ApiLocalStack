#!/bin/bash
set -e

# Espera a que LocalStack esté listo
awslocal s3 mb s3://testing-bucket || true

echo "LocalStack setup completed"
exit 0
