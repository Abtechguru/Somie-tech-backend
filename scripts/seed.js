// Database seeder script

const path = require('path');
const fs = require('fs').promises;

// Seeder configuration
const config = {
  seedDir: path.join(__dirname, '../seeds'),
  environment: process.env.NODE_ENV || 'development'
};

// Get all seed files
async function getSeedFiles() {
  try {
    const files = await fs.readdir(config.seedDir);
    return files.filter(f => f.endsWith('.js')).sort();
  } catch (err) {
    console.error('Error reading seeds directory:', err);
    process.exit(1);
  }
}

// Run a single seed file
async function runSeed(file) {
  try {
    console.log(`Running seed: ${file}`);
    const seed = require(path.join(config.seedDir, file));
    
    if (typeof seed.run !== 'function') {
      throw new Error(`Seed ${file} has no run() function`);
    }

    await seed.run();
    console.log(`Completed seed: ${file}`);
  } catch (err) {
    console.error(`Failed to run seed ${file}:`, err);
    throw err;
  }
}

// Check if environment is allowed
function checkEnvironment() {
  const allowedEnvs = ['development', 'test'];
  if (!allowedEnvs.includes(config.environment)) {
    console.error(`Cannot run seeds in ${config.environment} environment`);
    process.exit(1);
  }
}

// Main seed function
async function seed() {
  try {
    checkEnvironment();
    console.log(`Starting seeds in ${config.environment} environment...`);
    
    const files = await getSeedFiles();
    for (const file of files) {
      await runSeed(file);
    }
    
    console.log('All seeds completed successfully');
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

// Run seeds if called directly
if (require.main === module) {
  seed();
}

module.exports = { seed };