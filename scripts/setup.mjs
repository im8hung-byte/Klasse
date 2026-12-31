#!/usr/bin/env node
/**
 * Automated local & CI environment setup + Render Blueprint (`render.yaml`) validator.
 *
 * Usage:
 *   npm run setup       # Creates/updates .env safely, generates SETUP_PASSCODE if blank, checks directories & render.yaml
 *   npm run env:check   # Non-mutating validation check suitable for CI / pre-deploy
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const isCheckOnly = process.argv.includes('--check');
const root = process.cwd();
const envExamplePath = path.join(root, '.env.example');
const envPath = path.join(root, '.env');
const renderYamlPath = path.join(root, 'render.yaml');
const dataDirPath = path.join(root, 'data');

const requiredBlueprintTokens = [
  'services:',
  'healthCheckPath: /api/health',
  'buildCommand: npm install --include=dev && npm run env:check && npm run build',
  'startCommand: npm start',
  'DATABASE_URL',
  'SETUP_PASSCODE',
  'generateValue: true',
  'databases:',
  'plan: basic-256mb',
  'NODE_ENV',
];

function fail(msg) {
  console.error(`[setup] ERROR: ${msg}`);
  process.exit(1);
}

function log(msg) {
  console.log(`[setup] ${msg}`);
}

// 1. Node.js runtime version check
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (!Number.isFinite(nodeMajor) || nodeMajor < 20) {
  fail(`Node.js >= 20 required (detected ${process.versions.node}).`);
}
log(`Node.js ${process.versions.node} OK`);

// 2. Verify .env.example exists and parse declared keys
if (!fs.existsSync(envExamplePath)) {
  fail('.env.example is missing.');
}
const exampleContent = fs.readFileSync(envExamplePath, 'utf8');
const exampleKeys = exampleContent
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#') && line.includes('='))
  .map((line) => line.slice(0, line.indexOf('=')));
log(`.env.example defines ${exampleKeys.length} environment variables.`);

// 3. Validate Render Blueprint (render.yaml)
if (!fs.existsSync(renderYamlPath)) {
  fail('render.yaml Blueprint is missing.');
}
const renderYaml = fs.readFileSync(renderYamlPath, 'utf8');
for (const token of requiredBlueprintTokens) {
  if (!renderYaml.includes(token)) {
    fail(`render.yaml is missing required Blueprint entry: "${token}"`);
  }
}

const postDeployOptionalKeys = new Set([
  'ADMIN_EMAIL',
  'ADMIN_PASSCODE',
  'CONTACT_EMAIL',
  'APP_URL',
  'RESEND_API_KEY',
  'EMAIL_FROM',
  'GEMINI_API_KEY',
]);
const requiredInRender = exampleKeys.filter((key) => !postDeployOptionalKeys.has(key));
const missingInRender = requiredInRender.filter(
  (key) => !renderYaml.includes(`key: ${key}`),
);
if (missingInRender.length > 0) {
  fail(`render.yaml is missing env var keys from .env.example: ${missingInRender.join(', ')}`);
}
log(
  `render.yaml Blueprint validated (${requiredInRender.length}/${requiredInRender.length} setup keys synced; ${postDeployOptionalKeys.size} post-deploy keys deferred).`,
);

if (isCheckOnly) {
  log('Non-mutating environment & Render Blueprint check passed.');
  process.exit(0);
}

// 4. Create local SQLite data directory if missing
if (!fs.existsSync(dataDirPath)) {
  fs.mkdirSync(dataDirPath, { recursive: true });
  log('Created local SQLite storage directory: data/');
} else {
  log('Local storage directory data/ already exists.');
}

// 5. Bootstrap local .env safely without overwriting existing user values
let envContent = '';
if (!fs.existsSync(envPath)) {
  envContent = exampleContent;
  const generatedCode = crypto.randomBytes(18).toString('base64url');
  envContent = envContent.replace(/^SETUP_PASSCODE=.*$/m, `SETUP_PASSCODE=${generatedCode}`);
  fs.writeFileSync(envPath, envContent, { encoding: 'utf8', mode: 0o600 });
  log('Created local .env from .env.example with a fresh cryptographic SETUP_PASSCODE.');
} else {
  envContent = fs.readFileSync(envPath, 'utf8');
  let updated = false;

  // Add any newly declared keys from .env.example without touching existing values
  const existingKeys = new Set(
    envContent
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => line.slice(0, line.indexOf('='))),
  );
  const toAppend = exampleKeys.filter((k) => !existingKeys.has(k));
  if (toAppend.length > 0) {
    envContent = `${envContent.trimEnd()}\n\n# Added by npm run setup\n${toAppend.map((k) => `${k}=`).join('\n')}\n`;
    updated = true;
    log(`Appended missing env keys to .env: ${toAppend.join(', ')}`);
  }

  // Generate SETUP_PASSCODE only if explicitly empty
  if (/^SETUP_PASSCODE=\s*$/m.test(envContent)) {
    const generatedCode = crypto.randomBytes(18).toString('base64url');
    envContent = envContent.replace(/^SETUP_PASSCODE=\s*$/m, `SETUP_PASSCODE=${generatedCode}`);
    updated = true;
    log('Generated cryptographic SETUP_PASSCODE in local .env.');
  }

  if (updated) {
    fs.writeFileSync(envPath, envContent, { encoding: 'utf8', mode: 0o600 });
  } else {
    log('Existing .env is already complete (no changes made).');
  }
}

log('Ready! Next steps:');
log('  • Local dev : run `npm run dev` and open http://localhost:3000');
log('  • Render.com: push to GitHub → New + → Blueprint → select this repo (render.yaml auto-configures DB + env).');
