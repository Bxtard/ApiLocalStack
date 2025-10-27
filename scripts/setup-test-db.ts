import { Client } from 'pg';
import { config } from 'dotenv';
import { resolve } from 'path';

// Load test environment
config({ path: resolve(__dirname, '../.env.test') });

async function setupTestDatabase() {
  console.log('Setting up test database...');

  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: 'postgres', // Connect to default database first
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL');

    // Drop test database if exists
    try {
      await client.query('DROP DATABASE IF EXISTS filemanagement_test');
      console.log('Dropped existing test database');
    } catch (error) {
      console.log('No existing test database to drop');
    }

    // Create test database
    await client.query('CREATE DATABASE filemanagement_test');
    console.log('Created test database: filemanagement_test');

    console.log('Test database setup complete!');
  } catch (error) {
    console.error('Error setting up test database:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

setupTestDatabase();
