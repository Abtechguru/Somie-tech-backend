// Database migration script

const path = require('path');
const fs = require('fs').promises;

// Migration configuration
const config = {
  migrationDir: path.join(__dirname, '../migrations'),
  tableName: '_migrations'
};

// Get all migration files
async function getMigrationFiles() {
  try {
    const files = await fs.readdir(config.migrationDir);
    return files.filter(f => f.endsWith('.js')).sort();
  } catch (err) {
    console.error('Error reading migrations directory:', err);
    process.exit(1);
  }
}

// Run a single migration
async function runMigration(file) {
  try {
    console.log(`Running migration: ${file}`);
    const migration = require(path.join(config.migrationDir, file));
    
    if (typeof migration.up !== 'function') {
      throw new Error(`Migration ${file} has no up() function`);
    }

    await migration.up();
    await recordMigration(file);
    console.log(`Completed migration: ${file}`);
  } catch (err) {
    console.error(`Failed to run migration ${file}:`, err);
    throw err;
  }
}

// Record successful migration
async function recordMigration(file) {
  // TODO: Implement recording migration in database
  console.log(`Recording migration: ${file}`);
}

// Main migration function
async function migrate() {
  try {
    console.log('Starting migrations...');
    const files = await getMigrationFiles();
    
    for (const file of files) {
      await runMigration(file);
    }
    
    console.log('All migrations completed successfully');
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

// Run migrations if called directly
if (require.main === module) {
  migrate();
}

module.exports = { migrate };