import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');
const SRC_DIR = join(ROOT, 'src');

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? listSourceFiles(full) : [full];
  });
}

describe('repository contract', () => {
  // Static half of AC-12 (gating in `ci / verify`; the browser half lives in e2e/smoke.spec.ts).
  it('AC-12 (static): src/ has a converter page, no "use server" module and no src/app/api route', () => {
    expect(existsSync(join(SRC_DIR, 'app', 'page.tsx'))).toBe(true);
    expect(existsSync(join(SRC_DIR, 'app', 'api'))).toBe(false);
    const serverModules = listSourceFiles(SRC_DIR).filter((f) =>
      /^\s*(['"])use server\1/m.test(readFileSync(f, 'utf8')),
    );
    expect(serverModules).toEqual([]);
  });

  // Supports AC-13: the scripts ci.yml and CLAUDE.md call must exist and pnpm must be pinned.
  it('AC-13 (scripts): package.json pins pnpm and defines typecheck, lint, test, build and test:e2e', () => {
    const pkgPath = join(ROOT, 'package.json');
    expect(existsSync(pkgPath)).toBe(true);
    const pkg: unknown = JSON.parse(readFileSync(pkgPath, 'utf8'));
    expect(pkg).toMatchObject({
      packageManager: expect.stringMatching(/^pnpm@\d+\.\d+\.\d+/),
      scripts: {
        typecheck: expect.any(String),
        lint: expect.any(String),
        test: expect.any(String),
        build: expect.any(String),
        'test:e2e': expect.any(String),
      },
      devDependencies: { '@playwright/test': '1.64.1' },
    });
  });
});
