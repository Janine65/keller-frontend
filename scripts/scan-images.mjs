import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const environment = process.argv[2];
if (!['prod', 'dev'].includes(environment)) {
  throw new Error('Scan environment must be prod or dev.');
}

const composeFile = environment === 'prod' ? 'docker-compose.yml' : 'docker-compose-test.yml';
const output = execFileSync('docker', [
  'compose', '-f', composeFile, 'config', '--images', 'keller-backend', 'keller-frontend',
], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const images = [...new Set(output.trim().split('\n').map(image => image.trim()).filter(Boolean))];
if (images.length !== 2) throw new Error('Compose must provide two distinct app images.');

mkdirSync('trivy_scans', { recursive: true });

for (const image of images) {
  console.log(`Trivy checks ${image} for vulnerabilities of all severities.`);
  execFileSync('trivy', [
    'image', '--image-src', 'docker', '--scanners', 'vuln', '-f', 'json',
    '-o', `trivy_scans/${image.replace(/[:/]/g, '_')}.json`,
    '--disable-telemetry', image,
  ], { stdio: 'inherit' });
  execFileSync('trivy', [
    'image', '--image-src', 'docker', '--scanners', 'vuln', '-f', 'json',
    '-o', '/dev/null', '--severity', 'CRITICAL', '--exit-code', '1',
    '--disable-telemetry', image,
  ], { stdio: 'inherit' });
}
