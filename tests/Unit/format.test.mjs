import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const source = ts.transpileModule(
    readFileSync('resources/js/lib/format.ts', 'utf8'),
    {
        compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
        },
    },
).outputText;
const { formatMonths, isSlug, slugInput } = await import(
    `data:text/javascript,${encodeURIComponent(source)}`
);

void test('formatMonths spells out years and months', () => {
    assert.equal(formatMonths(0), '0 months');
    assert.equal(formatMonths(1), '1 month');
    assert.equal(formatMonths(11), '11 months');
    assert.equal(formatMonths(12), '1 year');
    assert.equal(formatMonths(63), '5 years 3 months');
    assert.equal(formatMonths(25), '2 years 1 month');
});

void test('slugInput keeps a typed hyphen but only allowed characters', () => {
    assert.equal(slugInput('kalinaw-'), 'kalinaw-');
    assert.equal(slugInput('Kalinaw_Staffing'), 'kalinaw-staffing');
    assert.equal(slugInput('-a--b c'), 'a-b-c');
});

void test('isSlug matches the public agency route', () => {
    assert.equal(isSlug('kalinaw-staffing'), true);
    assert.equal(isSlug('kalinaw-'), false);
    assert.equal(isSlug('kalinaw--staffing'), false);
    assert.equal(isSlug('Kalinaw'), false);
});
