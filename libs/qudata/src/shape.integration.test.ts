import { execFile } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { type } from 'arktype';
import { expect, test } from 'vitest';
import { serializeShape } from './shape.js';

const run = promisify(execFile);

test('a shape rebuilt in a fresh process equals the original', async () => {
    const shape = type({
        id: 'string',
        'age?': '0<=number.integer<150',
        tags: "('a'|'b')[]",
    });
    const dir = await mkdtemp(join(tmpdir(), 'qudata-shape-'));
    const file = join(dir, 'users.schema.json');
    await writeFile(file, JSON.stringify(serializeShape(shape)));
    const script = `
        import { readFileSync } from 'node:fs';
        import { type } from 'arktype';
        const json = JSON.parse(readFileSync(process.argv[1], 'utf8'));
        process.stdout.write(JSON.stringify(type.schema(json).json));
    `;
    const { stdout } = await run(
        process.execPath,
        ['--input-type=module', '-e', script, file],
        { cwd: import.meta.dirname },
    );
    expect(type.schema(JSON.parse(stdout)).equals(shape)).toBe(true);
});
