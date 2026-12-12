import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const source = ts.transpileModule(
    readFileSync('resources/js/lib/trend.ts', 'utf8'),
    {
        compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
        },
    },
).outputText;
const { groupTrend } = await import(
    `data:text/javascript,${encodeURIComponent(source)}`
);

const days = (count) =>
    Array.from({ length: count }, (_, i) => ({
        date: `2026-01-${String(i + 1).padStart(2, '0')}`,
        applications: 1,
        endorsed: i === 0 ? 1 : 0,
    }));

void test('days are grouped into weeks that end on the last day', () => {
    const weeks = groupTrend(days(10), 7);

    assert.deepEqual(weeks, [
        {
            date: '2026-01-01',
            endDate: '2026-01-03',
            applications: 3,
            endorsed: 1,
        },
        {
            date: '2026-01-04',
            endDate: '2026-01-10',
            applications: 7,
            endorsed: 0,
        },
    ]);
});

void test('a group size of one keeps every day', () => {
    assert.equal(groupTrend(days(5), 1).length, 5);
    assert.deepEqual(groupTrend(days(1), 1)[0], {
        date: '2026-01-01',
        endDate: '2026-01-01',
        applications: 1,
        endorsed: 1,
    });
});
