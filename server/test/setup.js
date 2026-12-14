// Load before any repository can read server/.env.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'npg_xxxx';
