import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';
import ts from 'typescript';

const jsx = (type, props) => ({ type, props });

function load(file, imports) {
    const exports = {};

    compileFunction(
        ts.transpileModule(readFileSync(file, 'utf8'), {
            compilerOptions: {
                module: ts.ModuleKind.CommonJS,
                target: ts.ScriptTarget.ES2022,
                jsx: ts.JsxEmit.ReactJSX,
            },
        }).outputText,
        ['require', 'exports'],
    )((name) => imports[name] ?? {}, exports);

    return exports;
}

/** The Agency job screens with every visit and toast recorded in `calls`. */
function screens({ agencyUnavailable = false } = {}) {
    const calls = [];
    const imports = {
        react: { useRef: () => ({}), useState: (value) => [value, () => {}] },
        'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
        '@inertiajs/react': {
            router: {
                get: (url, _data, options) => {
                    calls.push(`get ${url}`);
                    options?.onSuccess?.();
                },
                patch: (url) => calls.push(`patch ${url}`),
            },
            setLayoutProps: () => {},
            usePage: () => ({ props: { agencyUnavailable } }),
        },
        sonner: { toast: { info: (message) => calls.push(message) } },
        '@/components/system/system-row-menu': { SystemRowMenu: 'Menu' },
        '@/components/dashboard/job-post-detail': {
            JobPostDetail: 'Detail',
            shortJobTitle: (title) => title,
        },
        '@/routes/dashboard': { jobs: () => '/jobs' },
        '@/routes/dashboard/jobs': Object.fromEntries(
            ['archive', 'edit', 'show', 'status'].map((name) => [
                name,
                (id) => ({ url: `/jobs/${id}/${name}` }),
            ]),
        ),
    };
    const actions = load(
        'resources/js/components/dashboard/job-post-actions.tsx',
        imports,
    );
    const page = load('resources/js/pages/dashboard/jobs/show.tsx', {
        ...imports,
        '@/components/dashboard/job-post-actions': actions,
    });

    return {
        calls,
        menu: (post) =>
            actions
                .JobPostActionsMenu({ post })
                .props.children.find((child) => child.type === 'Menu').props
                .actions,
        detail: (jobPost) =>
            page
                .default({ jobPost, canManage: true })
                .props.children.find((child) => child.type === 'Detail').props,
    };
}

const post = (display_status, closing_date_passed = false) => ({
    id: 1,
    job_title: 'Welder',
    display_status,
    closing_date_passed,
});
const menuLabels = (displayStatus, options) =>
    screens(options)
        .menu(post(displayStatus))
        .map((action) => action.label);

/** What reopening does from the row menu and from the job page. */
function reopen(jobPost) {
    const list = screens();
    list.menu(jobPost)
        .find((action) => action.label === 'Reopen job post')
        .onSelect();
    const page = screens();
    page.detail(jobPost).onStatusChange('reopen');

    return [list.calls, page.calls];
}

await test('an archived job post can only be viewed, as the server refuses to edit it', () => {
    assert.deepEqual(menuLabels('archived'), ['View details']);
    assert.ok(menuLabels('active').includes('Edit job post'));
});

await test('reopening after the closing date goes to the edit page and says what to do next', () => {
    const expected = [
        'get /jobs/1/edit',
        'Set a new closing date, then reopen the job post.',
    ];
    assert.deepEqual(reopen(post('closed', true)), [expected, expected]);
});

await test('reopening with an open closing date changes the status directly', () => {
    const expected = ['patch /jobs/1/status'];
    assert.deepEqual(reopen(post('closed')), [expected, expected]);
});

await test('staff of an unavailable agency can only view job posts', () => {
    const unavailable = { agencyUnavailable: true };
    assert.deepEqual(menuLabels('active', unavailable), ['View details']);
    assert.deepEqual(menuLabels('closed', unavailable), ['View details']);
    assert.equal(screens(unavailable).detail(post('active')).canManage, false);
    assert.equal(screens().detail(post('active')).canManage, true);
});
