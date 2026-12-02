import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('Clean Architecture Boundary Guard for src/performance/domain/ (T005)', () => {
  it('domain modules have zero imports of React, Three.js, Zustand, DOM, or browser globals', () => {
    const domainDir = join(process.cwd(), 'src', 'performance', 'domain');
    const files = readdirSync(domainDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      /from\s+['"]react['"]/,
      /from\s+['"]three['"]/,
      /from\s+['"]zustand['"]/,
      /\bwindow\b/,
      /\bdocument\b/,
      /\blocalStorage\b/,
      /\bnavigator\b/,
    ];

    for (const file of files) {
      const content = readFileSync(join(domainDir, file), 'utf8');
      for (const pattern of forbiddenPatterns) {
        expect(
          pattern.test(content),
          `Forbidden dependency ${pattern} detected inside pure domain module ${file}`
        ).toBe(false);
      }
    }
  });
});
