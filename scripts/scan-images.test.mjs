import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const script = fileURLToPath(new URL('./scan-images.mjs', import.meta.url));

function runScan(environment, { fail = false, failGate = false, images = 'example/backend:test\nexample/frontend:test' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'keller-scan-'));
  try {
    writeFileSync(join(dir, 'docker'), '#!/bin/sh\nprintf "docker %s\\n" "$*" >> "$SCAN_LOG"\nprintf "%s\\n" "$SCAN_IMAGES"\n', { mode: 0o755 });
    writeFileSync(join(dir, 'trivy'), '#!/bin/sh\nprintf "trivy %s\\n" "$*" >> "$SCAN_LOG"\nif [ "$SCAN_FAIL" = 1 ]; then exit 1; fi\ncase "$*" in *"--severity CRITICAL"*) if [ "$SCAN_FAIL_GATE" = 1 ]; then exit 1; fi;; esac\n', { mode: 0o755 });
    const result = spawnSync(process.execPath, [script, environment], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, SCAN_LOG: join(dir, 'log'), SCAN_IMAGES: images, SCAN_FAIL: fail ? '1' : '0', SCAN_FAIL_GATE: failGate ? '1' : '0' },
    });
    const log = result.status === 0 || environment !== 'invalid' ? readFileSync(join(dir, 'log'), 'utf8') : '';
    return { result, log };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('scans Compose images with the production and development configurations', () => {
  for (const [environment, composeFile] of [['prod', 'docker-compose.yml'], ['dev', 'docker-compose-test.yml']]) {
    const { result, log } = runScan(environment);
    assert.equal(result.status, 0, result.stderr);
    const lines = log.trim().split('\n');
    assert.equal(lines[0], `docker compose -f ${composeFile} config --images keller-backend keller-frontend`);
    for (const [index, image] of ['example/backend:test', 'example/frontend:test'].entries()) {
      assert.equal(lines[index * 2 + 1], `trivy image --image-src docker --scanners vuln -f json -o trivy_scans/${image.replace(/[:/]/g, '_')}.json --disable-telemetry ${image}`);
      assert.equal(lines[index * 2 + 2], `trivy image --image-src docker --scanners vuln -f json -o /dev/null --severity CRITICAL --exit-code 1 --disable-telemetry ${image}`);
    }
    assert.equal(lines.length, 5);
  }
});

test('stops on scan errors or an unexpected image list', () => {
  const failedScan = runScan('prod', { fail: true });
  assert.notEqual(failedScan.result.status, 0);
  assert.equal(failedScan.log.trim().split('\n').length, 2);

  const criticalFinding = runScan('prod', { failGate: true });
  assert.notEqual(criticalFinding.result.status, 0);
  assert.equal(criticalFinding.log.trim().split('\n').length, 3);

  const missingImage = runScan('prod', { images: 'example/backend:test' });
  assert.notEqual(missingImage.result.status, 0);
  assert.doesNotMatch(missingImage.log, /trivy/);

  assert.notEqual(runScan('invalid').result.status, 0);
});
