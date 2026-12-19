import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

// Guards the backend test layout: every spec and test-support file lives under
// `backend/tests/`, and `src/` holds no test file and no directory named
// `tests`. Only the filesystem is read — no app bootstrap, no DB.

const TESTS_ROOT = __dirname;
const SRC_ROOT = resolve(__dirname, '..', 'src');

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

// Every file and directory below `dir`.
function walkTree(dir: string): TreeEntry[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);

    if (entry.name === 'node_modules') {
      return [];
    }

    const current = { path, name: entry.name, isDirectory: entry.isDirectory() };

    return current.isDirectory ? [current, ...walkTree(path)] : [current];
  });
}

function isMisplaced({ name, isDirectory }: TreeEntry): boolean {
  return isDirectory ? name === 'tests' : TEST_FILE_PATTERNS.some((pattern) => pattern.test(name));
}

// Paths (relative to `srcRoot`) of test directories and test files inside it.
function findMisplacedTestPaths(srcRoot: string): string[] {
  return walkTree(srcRoot)
    .filter(isMisplaced)
    .map((entry) => relative(srcRoot, entry.path))
    .sort();
}

describe('backend test layout', () => {
  it('keeps every backend test under tests/', () => {
    const misplaced = findMisplacedTestPaths(SRC_ROOT);

    if (misplaced.length > 0) {
      throw new Error(
        `Misplaced test paths under backend/src/: ${misplaced.join(', ')}. ` +
          'Backend tests must live under backend/tests/<module>/.',
      );
    }

    expect(misplaced).toEqual([]);
  });

  it('walks the production tree (so a broken walk cannot pass vacuously)', () => {
    const visited = walkTree(SRC_ROOT).map((entry) => relative(SRC_ROOT, entry.path));

    expect(visited).toEqual(
      expect.arrayContaining(['app.module.ts', 'auth', 'core', join('core', 'shared', 'lazy-module-loader.service.ts')]),
    );
  });

  it('finds the specs under the test root', () => {
    const specs = walkTree(TESTS_ROOT).filter((entry) => entry.name.endsWith('.spec.ts'));

    expect(specs.length).toBeGreaterThan(0);
  });
});

describe('backend test layout guard on a fixture tree', () => {
  let root: string;

  const createDirectory = (path: string): void => {
    mkdirSync(join(root, path), { recursive: true });
  };

  const createFile = (path: string): void => {
    createDirectory(dirname(path));
    writeFileSync(join(root, path), '');
  };

  const findInFixture = (): string[] => findMisplacedTestPaths(join(root, 'src'));

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'test-layout-'));
    createDirectory('src');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('flags a tests directory inside a module', () => {
    createDirectory(join('src', 'foo', 'tests'));

    expect(findInFixture()).toEqual([join('foo', 'tests')]);
  });

  it('flags a reintroduced src/tests directory', () => {
    createDirectory(join('src', 'tests'));

    expect(findInFixture()).toEqual(['tests']);
  });

  it.each(TEST_FILE_NAMES)('flags %s under src/', (name) => {
    createFile(join('src', 'foo', name));

    expect(findInFixture()).toEqual([join('foo', name)]);
  });

  it('accepts the same files under the test root', () => {
    TEST_FILE_NAMES.forEach((name) => createFile(join('tests', 'foo', name)));

    expect(findInFixture()).toEqual([]);
  });

  it('accepts ordinary source files', () => {
    createFile(join('src', 'foo', 'foo.service.ts'));
    createFile(join('src', 'foo', 'testing-utils.ts'));

    expect(findInFixture()).toEqual([]);
  });
});
