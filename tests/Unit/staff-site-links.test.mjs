import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';
import ts from 'typescript';

/** Stand-in URLs for the generated route helpers. */
const route = (path) => Object.assign(() => path, { url: () => path });
const routes = {
    '@/routes': {
        home: route('/'),
        profile: route('/profile'),
        applications: route('/applications'),
        contact: route('/contact'),
        privacy: route('/privacy'),
        terms: route('/terms'),
        accessibility: route('/accessibility'),
    },
    '@/routes/agencies': { index: route('/agencies') },
    '@/routes/jobs': { index: route('/jobs') },
    '@/routes/guides': { index: route('/guides'), show: route('/guides/one') },
    '@/routes/profile': { edit: route('/settings/profile') },
    '@/routes/dashboard': { overview: route('/dashboard/overview') },
    '@/routes/contact': { store: route('/contact') },
};

const sources = {
    '@/components/site/site-header': 'tsx',
    '@/components/site/site-footer': 'tsx',
    '@/components/site/signed-in-menu': 'tsx',
    '@/components/site/brand': 'tsx',
    '@/pages/contact': 'tsx',
    '@/data/contact': 'ts',
    '@/hooks/use-is-staff': 'ts',
    '@/lib/name-initials': 'ts',
};

/** Every link the component renders, with the given menu open. */
function renderLinks(path, exportName, auth, openMenu) {
    const jsx = (type, props) => ({ type, props });
    const stubs = {
        ...routes,
        react: {
            useEffect: () => {},
            // `false` is a closed drawer, `null` is no open menu: open both.
            useState: (value) => [
                path.endsWith('site-header')
                    ? value === null
                        ? openMenu
                        : true
                    : value,
                () => {},
            ],
        },
        'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
        '@inertiajs/react': {
            Link: 'a',
            Head: 'Head',
            router: {},
            usePage: () => ({ url: '/contact', props: { auth } }),
            useForm: (data) => ({ data, errors: {} }),
        },
    };
    const load = (name) => {
        if (!sources[name]) {
            return stubs[name] ?? {};
        }

        const exports = {};

        compileFunction(
            ts.transpileModule(
                readFileSync(
                    `${name.replace('@', 'resources/js')}.${sources[name]}`,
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
        )(load, exports);

        return exports;
    };

    const links = [];
    const walk = (node) => {
        if (Array.isArray(node)) {
            node.forEach(walk);
        } else if (typeof node?.type === 'function') {
            walk(node.type(node.props));
        } else if (node?.props) {
            if (node.props.href) {
                links.push(node.props);
            }

            walk(node.props.children);
        }
    };

    walk(jsx(load(path)[exportName], { subjects: [] }));

    return links;
}

const user = { id: 1, name: 'Ana Cruz', email: 'ana@example.com' };
const staff = { user, permissions: ['access dashboard'] };
const applicant = { user, permissions: [] };
const guest = { user: null, permissions: [] };

const headerLinks = (auth) =>
    ['jobs', 'resources', 'avatar'].flatMap((menu) =>
        renderLinks('@/components/site/site-header', 'SiteHeader', auth, menu),
    );
const footerLinks = (auth) =>
    renderLinks('@/components/site/site-footer', 'SiteFooter', auth);
const contactLinks = (auth) => renderLinks('@/pages/contact', 'default', auth);

const staffRedirects = ['/', '/agencies', '/applications', '/jobs', '/profile'];

/** The `redirect.staff` pages found among the links. */
const bouncing = (links) => {
    const paths = links.map(({ href }) => href.split(/[?#]/)[0]);

    return staffRedirects.filter((path) => paths.includes(path));
};
const testIds = (links) => links.map((link) => link['data-testid']);

await test('staff get no links that bounce them back to the dashboard', () => {
    assert.deepEqual(bouncing(headerLinks(staff)), []);
    assert.deepEqual(bouncing(footerLinks(staff)), []);
    assert.deepEqual(bouncing(contactLinks(staff)), []);
});

await test('staff keep the dashboard and contact links on desktop and mobile', () => {
    const ids = testIds(headerLinks(staff));

    for (const id of [
        'link-dashboard',
        'link-mobile-dashboard',
        'link-nav-contact',
        'link-mobile-contact',
        'link-account-settings',
    ]) {
        assert.ok(ids.includes(id), id);
    }
});

await test('applicants and guests keep every public link', () => {
    assert.deepEqual(bouncing(headerLinks(applicant)), staffRedirects);

    for (const auth of [applicant, guest]) {
        assert.deepEqual(bouncing(footerLinks(auth)), [
            '/',
            '/agencies',
            '/applications',
            '/jobs',
        ]);
        assert.deepEqual(bouncing(contactLinks(auth)), ['/jobs']);
        assert.ok(
            !testIds(headerLinks(auth)).includes('link-mobile-dashboard'),
        );
    }

    assert.deepEqual(bouncing(headerLinks(guest)), [
        '/',
        '/agencies',
        '/jobs',
        '/profile',
    ]);
});
