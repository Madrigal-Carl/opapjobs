import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';
import ts from 'typescript';

function loadHook(search) {
    const visits = [];
    const location = { pathname: '/dashboard/system/agencies', search };
    globalThis.window = { location };

    const react = {
        useState: (initial) => [
            typeof initial === 'function' ? initial() : initial,
            () => {},
        ],
        useCallback: (callback) => callback,
        useEffect: () => {},
        useRef: (value) => ({ current: value }),
    };
    const router = {
        replace({ url }) {
            visits.push(url);
            location.search = url.includes('?')
                ? url.slice(url.indexOf('?'))
                : '';
        },
    };

    const source = readFileSync('resources/js/hooks/use-url-state.ts', 'utf8');
    const compiled = ts.transpileModule(source, {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
        },
    }).outputText;
    const exports = {};
    compileFunction(compiled, ['require', 'exports'])(
        (name) =>
            name === 'react'
                ? react
                : {
                      router,
                      usePage: () => ({
                          url: location.pathname + location.search,
                      }),
                  },
        exports,
    );

    return { useUrlState: exports.useUrlState, visits };
}

await test('filters are read from the URL, with numbers parsed and missing keys falling back', () => {
    const { useUrlState } = loadHook('?q=manila&page=3&page_size=x');

    assert.equal(useUrlState('q', '')[0], 'manila');
    assert.equal(useUrlState('page', 1)[0], 3);
    assert.equal(useUrlState('status', 'all')[0], 'all');
    assert.equal(useUrlState('page_size', 10)[0], 10);
});

await test('changes are written to the URL, leaving out defaults and blanks', () => {
    const { useUrlState, visits } = loadHook('?q=manila&page=3');
    const [, setStatus] = useUrlState('status', 'all');
    const [, setPage] = useUrlState('page', 1);
    const [, setQ] = useUrlState('q', '');

    setStatus('suspended');
    setPage(1);
    setQ('  ');

    assert.deepEqual(visits, [
        '/dashboard/system/agencies?q=manila&page=3&status=suspended',
        '/dashboard/system/agencies?q=manila&status=suspended',
        '/dashboard/system/agencies?status=suspended',
    ]);
});
