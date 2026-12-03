import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('Clean Architecture Boundary Guard for server/src/domain/ (T003)', () => {
  it('domain modules have zero imports of node:*, ws, kafkajs, React, Three.js, Zustand, or browser globals', () => {
    const domainDir = join(process.cwd(), 'server', 'src', 'domain');
    const files = readdirSync(domainDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      /\bfrom\s+['"]node:[^'"]+['"]/,
      /\bfrom\s+['"](ws|kafkajs|react|three|zustand|http|fs|path|net)['"]/,
      /\bwindow\./,
      /\bdocument\./,
      /\bprocess\.env\b/,
    ];

    for (const file of files) {
      const content = readFileSync(join(domainDir, file), 'utf8');
      for (const pattern of forbiddenPatterns) {
        expect(
          pattern.test(content),
          `Forbidden dependency ${pattern} detected inside pure server domain module ${file}`
        ).toBe(false);
      }
    }
  });
});
