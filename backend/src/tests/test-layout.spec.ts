import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

// Guards the backend test layout: every spec and test-support file lives under
// `src/tests/`, and that is the only directory named `tests`. Only the
// filesystem is read — no app bootstrap, no DB.

const SRC_ROOT = resolve(__dirname, '..');
const TESTS_ROOT = join(SRC_ROOT, 'tests');

const TEST_FILE_PATTERNS = [/\.(spec|e2e-spec|integration-spec)\.ts$/, /\.(e2e-)?test-support\.ts$/];

const TEST_FILE_NAMES = [
  'bar.spec.ts',
  'bar.e2e-spec.ts',
  'bar.integration-spec.ts',
  'bar.test-support.ts',
  'bar.e2e-test-support.ts',
];

interface TreeEntry {
  path: string;
  name: string;
  isDirectory: boolean;
}

// Every file and directory below `dir`, without listing or entering `skippedDir`.
function walkTree(dir: string, skippedDir?: string): TreeEntry[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);

    if (path === skippedDir || entry.name === 'node_modules') {
      return [];
    }

    const current = { path, name: entry.name, isDirectory: entry.isDirectory() };

    return current.isDirectory ? [current, ...walkTree(path, skippedDir)] : [current];
  });
}

function isMisplaced({ name, isDirectory }: TreeEntry): boolean {
  return isDirectory ? name === 'tests' : TEST_FILE_PATTERNS.some((pattern) => pattern.test(name));
}

// Paths (relative to `srcRoot`) of test directories and test files outside `testsRoot`.
function findMisplacedTestPaths(srcRoot: string, testsRoot: string): string[] {
  return walkTree(srcRoot, testsRoot)
    .filter(isMisplaced)
    .map((entry) => relative(srcRoot, entry.path))
    .sort();
}

describe('backend test layout', () => {
  it('keeps every backend test under src/tests', () => {
    const misplaced = findMisplacedTestPaths(SRC_ROOT, TESTS_ROOT);

    if (misplaced.length > 0) {
      throw new Error(
        `Misplaced test paths under backend/src/: ${misplaced.join(', ')}. ` +
          'Backend tests must live under backend/src/tests/<module>/.',
      );
    }

    expect(misplaced).toEqual([]);
  });

  it('walks the production tree (so a broken walk cannot pass vacuously)', () => {
    const visited = walkTree(SRC_ROOT, TESTS_ROOT).map((entry) => relative(SRC_ROOT, entry.path));

    expect(visited).toEqual(
      expect.arrayContaining(['app.module.ts', 'auth', 'core', join('core', 'lazy-module-loader.service.ts')]),
    );
  });

  it('finds the specs under the test root', () => {
    const specs = walkTree(TESTS_ROOT).filter((entry) => entry.name.endsWith('.spec.ts'));

    expect(specs.length).toBeGreaterThan(0);
  });
});

describe('backend test layout guard on a fixture tree', () => {
  let root: string;

  const createFile = (path: string): void => {
    mkdirSync(join(root, dirname(path)), { recursive: true });
    writeFileSync(join(root, path), '');
  };

  const findInFixture = (): string[] => findMisplacedTestPaths(root, join(root, 'tests'));

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'test-layout-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('flags a tests directory inside a module', () => {
    mkdirSync(join(root, 'foo', 'tests'), { recursive: true });

    expect(findInFixture()).toEqual([join('foo', 'tests')]);
  });

  it.each(TEST_FILE_NAMES)('flags %s outside the test root', (name) => {
    createFile(join('foo', name));

    expect(findInFixture()).toEqual([join('foo', name)]);
  });

  it('accepts the same files under the test root', () => {
    TEST_FILE_NAMES.forEach((name) => createFile(join('tests', 'foo', name)));

    expect(findInFixture()).toEqual([]);
  });

  it('accepts ordinary source files', () => {
    createFile(join('foo', 'foo.service.ts'));
    createFile(join('foo', 'testing-utils.ts'));

    expect(findInFixture()).toEqual([]);
  });
});
