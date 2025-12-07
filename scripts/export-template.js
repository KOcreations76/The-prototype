const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

// Create output directory if it doesn't exist
const outputDir = path.join(__dirname, '..', 'exports');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Create timestamp for unique filename
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const outputPath = path.join(outputDir, `chatgpt-firebase-export-${timestamp}.zip`);
const output = fs.createWriteStream(outputPath);

const archive = archiver('zip', {
  zlib: { level: 9 }
});

output.on('close', () => {
  console.log(`✅ Project export created successfully!`);
  console.log(`📁 File: ${outputPath}`);
  console.log(`📦 Size: ${(archive.pointer() / 1024 / 1024).toFixed(2)} MB`);
  console.log('\n📋 Project Structure:');
  console.log('- chatgpt-firebase/ (main project)');
  console.log('  ├── studio/ (Next.js frontend)');
  console.log('  └── functions/ (Firebase functions)');
});

archive.on('error', (err) => {
  console.error('❌ Error creating export:', err);
  throw err;
});

archive.pipe(output);

const projectRoot = path.join(__dirname, '..');
const excludePatterns = [
  'node_modules',
  '.next',
  '.git',
  'exports',
  '*.zip',
  '.env*',
  '.DS_Store',
  '*.log',
  'npm-debug.log*',
  'yarn-debug.log*',
  'yarn-error.log*',
  '*.pem',
  '*.key',
  '**/node_modules/**'  // Exclude ALL node_modules folders
];

archive.glob('**/*', {
  cwd: projectRoot,
  ignore: excludePatterns,
  dot: true
}, {
  prefix: 'chatgpt-firebase-export/'
});

archive.finalize();
