import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';
import ts from 'typescript';

/** The labels the row menu offers for a job post in the given state. */
function menuLabels(displayStatus) {
    const jsx = (type, props) => ({ type, props });
    const imports = {
        react: { useRef: () => ({}), useState: (value) => [value, () => {}] },
        'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
        '@/components/system/system-row-menu': { SystemRowMenu: 'Menu' },
    };
    const exports = {};

    compileFunction(
        ts.transpileModule(
            readFileSync(
                'resources/js/components/dashboard/job-post-actions.tsx',
                'utf8',
            ),
            {
                compilerOptions: {
                    module: ts.ModuleKind.CommonJS,
                    target: ts.ScriptTarget.ES2022,
                    jsx: ts.JsxEmit.ReactJSX,
                },
            },
        ).outputText,
        ['require', 'exports'],
    )((name) => imports[name] ?? {}, exports);

    const tree = exports.JobPostActionsMenu({
        post: { id: 1, job_title: 'Welder', display_status: displayStatus },
    });

    return tree.props.children
        .find((child) => child.type === 'Menu')
        .props.actions.map((action) => action.label);
}

await test('an archived job post can only be viewed, as the server refuses to edit it', () => {
    assert.deepEqual(menuLabels('archived'), ['View details']);
    assert.ok(menuLabels('active').includes('Edit job post'));
});
