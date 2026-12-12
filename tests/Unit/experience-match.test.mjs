import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const asModule = (source) =>
    `data:text/javascript,${encodeURIComponent(
        ts.transpileModule(source, {
            compilerOptions: {
                module: ts.ModuleKind.ESNext,
                target: ts.ScriptTarget.ES2022,
            },
        }).outputText,
    )}`;
const format = asModule(readFileSync('resources/js/lib/format.ts', 'utf8'));
const { experienceMatch } = await import(
    asModule(
        readFileSync('resources/js/lib/experience-match.ts', 'utf8').replace(
            "'@/lib/format'",
            JSON.stringify(format),
        ),
    )
);

void test('experience is measured against the job minimum', () => {
    assert.deepEqual(experienceMatch(94, 2), {
        score: 100,
        met: true,
        line: ['Experience', '7 years 10 months of 2 years'],
    });
    assert.deepEqual(experienceMatch(12, 2), {
        score: 50,
        met: false,
        line: ['Experience', '1 year of 2 years'],
    });
    assert.deepEqual(experienceMatch(0, 1), {
        score: 0,
        met: false,
        line: ['Experience', '0 months of 1 year'],
    });
});

void test('a job with no minimum counts any experience as met', () => {
    assert.deepEqual(experienceMatch(5, null), {
        score: 100,
        met: true,
        line: ['Experience', '5 months · none required'],
    });
    assert.deepEqual(experienceMatch(0, 0), {
        score: 100,
        met: true,
        line: ['Experience', '0 months · none required'],
    });
});
