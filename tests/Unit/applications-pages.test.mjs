import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';
import * as jsxRuntime from 'react/jsx-runtime';
import ts from 'typescript';

function loadModule(path, imports) {
    const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
        compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
            jsx: ts.JsxEmit.ReactJSX,
        },
    }).outputText;
    const exports = {};
    compileFunction(compiled, ['require', 'exports'])((name) => {
        if (imports) return imports[name] ?? {};
        const dependency = name.startsWith('@/')
            ? resolve('resources/js', name.slice(2))
            : resolve(dirname(path), name);
        return loadModule(`${dependency}.ts`);
    }, exports);
    return exports;
}

await test('application table uses server rows, pagination, stage labels and deferred KPIs', () => {
    let tableOptions;
    const filterChanges = [];
    const visits = [];
    const filters = { q: null, stage: null, sort: 'newest', per_page: 10 };
    const serverTable = {
        values: filters,
        page: 2,
        loading: true,
        setFilter: (...args) => filterChanges.push(args),
        reset: () => {},
        setPage: () => {},
    };
    const applicationsList = loadModule(
        'resources/js/components/dashboard/applications-list.tsx',
        {
            'react/jsx-runtime': jsxRuntime,
            react: {
                useState: (initial) => [initial, () => {}],
            },
            '@/components/dashboard/application-actions': {
                RejectApplicationDialog: () => null,
                useApplicationStageTransition: () => ({
                    processing: false,
                    proceed: () => {},
                    reject: () => {},
                }),
            },
            '@inertiajs/react': {
                router: { get: (url) => visits.push(url) },
            },
            '@/components/system/system-row-menu': {
                SystemRowMenu: 'system-row-menu',
            },
            '@/hooks/use-server-table': {
                useServerTable(options) {
                    tableOptions = options;
                    return serverTable;
                },
            },
            '@/routes/dashboard/applications': {
                exportMethod: ({ query }) => ({
                    url: `/dashboard/applications/export?${new URLSearchParams(query)}`,
                }),
                show: (id) => ({ url: `/dashboard/applications/${id}` }),
            },
            '@/types/dashboard-application': loadModule(
                'resources/js/types/dashboard-application.ts',
            ),
        },
    );
    const { default: Applications } = loadModule(
        'resources/js/pages/dashboard/applications.tsx',
        {
            'react/jsx-runtime': jsxRuntime,
            '@/components/dashboard/applications-list': applicationsList,
            '@/routes/dashboard': {
                applications: () => ({ url: '/dashboard/applications' }),
            },
        },
    );
    const row = {
        id: 42,
        applicant_name: 'Maria Santos',
        job_title: 'Welder',
        employer_name: null,
        job_order_number: 'JO-2026-0001',
        stage: 'reviewed',
        submitted_at: new Date(2026, 9, 1, 12).toISOString(),
        available_transitions: ['proceed', 'reject'],
        can_proceed: true,
        next_stage: 'shortlisted',
        can_reject: true,
    };
    const props = {
        applications: { data: [row], meta: { current_page: 2, last_page: 3 } },
        filters,
        canManageApplications: true,
    };
    const render = (kpis) => {
        const list = Applications({ ...props, kpis });
        return list.type(list.props).props.children[1].props.children;
    };
    const [, kpiGrid, tableElement] = render();
    const table = tableElement.props;

    assert.equal(tableOptions.url, '/dashboard/applications');
    assert.deepEqual(tableOptions.only, ['applications', 'filters']);
    assert.equal(tableOptions.page, 2);
    assert.equal(tableOptions.filters, filters);
    assert.deepEqual(tableOptions.defaults, filters);
    assert.equal(table.data[0], row);
    assert.equal(table.loading, true);
    assert.equal(table.pagination.totalPages, 3);
    assert.equal(table.pagination.page, 2);
    assert.equal(table.pagination.onPageChange, serverTable.setPage);
    assert.equal(table.getRowId(row), '42');
    assert.equal(table.columns[0].cell(row).props.children, 'Maria Santos');
    assert.equal(table.columns[1].cell(row).props.children, 'Welder');
    assert.equal(table.columns[2].cell(row).props.children, 'JO-2026-0001');
    assert.equal(
        table.columns[2].cell({ ...row, job_order_number: null }).props
            .children,
        '—',
    );
    for (const [stage, label] of Object.entries({
        pending: 'Pending',
        reviewed: 'Reviewed',
        shortlisted: 'Shortlisted',
        for_interview: 'For Interview',
        endorsed: 'Endorsed',
        not_selected: 'Not Selected',
    })) {
        assert.equal(
            table.columns[3].cell({ ...row, stage }).props.stage,
            label,
        );
    }
    assert.equal(table.columns[4].cell(row), 'Oct 1, 2026');
    const fields = table.toolbar.props.children;
    fields[0].props.children.props.onChange('Maria');
    fields[1].props.children.props.onValueChange('oldest');
    fields[2].props.children.props.onValueChange('reviewed');
    fields[2].props.children.props.onValueChange('all');
    assert.deepEqual(filterChanges, [
        ['q', 'Maria'],
        ['sort', 'oldest'],
        ['stage', 'reviewed'],
        ['stage', null],
    ]);
    assert.equal(fields[3].props.onClick, serverTable.reset);
    assert.equal(fields[3].props.spinning, true);
    assert.ok(kpiGrid.props.children.every((card) => card.props.loading));
    const loaded = render({
        total_applicants: 12,
        new_today: 2,
        reviewed: 4,
        shortlisted: 3,
    });
    assert.deepEqual(
        loaded[1].props.children.map((card) => card.props.value),
        [12, 2, 4, 3],
    );
    assert.ok(loaded[1].props.children.every((card) => !card.props.loading));
    assert.equal(loaded[1].props.children[2].props.label, 'Reviewed');
    const menu = table.renderRowActions(row);
    const rowMenu = menu.type(menu.props).props.children[0];
    assert.equal(rowMenu.type, 'system-row-menu');
    const [viewItem, proceedItem, rejectItem] = rowMenu.props.actions;
    assert.equal(viewItem.label, 'View application');
    assert.equal(viewItem.testId, 'button-view-application-42');
    viewItem.onSelect();
    assert.deepEqual(visits, ['/dashboard/applications/42']);
    assert.equal(proceedItem.testId, 'button-proceed-application-42');
    assert.equal(proceedItem.label, 'Proceed to Shortlisted');
    assert.equal(proceedItem.disabled, false);
    assert.equal(rejectItem.testId, 'button-reject-application-42');
    assert.equal(rejectItem.destructive, true);

    const terminalMenu = table.renderRowActions({
        ...row,
        can_proceed: false,
        next_stage: null,
        can_reject: false,
    });
    const terminalRowMenu = terminalMenu.type(terminalMenu.props).props
        .children[0];
    assert.equal(terminalRowMenu.props.actions.length, 1);
});

await test('application detail uses the server application prop and keeps hooks before the missing-application return', () => {
    const transitionCalls = [];
    const autoReviewCalls = [];
    let layoutProps;
    let selectedState = 0;
    const { default: ShowApplication } = loadModule(
        'resources/js/pages/dashboard/applications/show.tsx',
        {
            'react/jsx-runtime': jsxRuntime,
            '@inertiajs/react': {
                Head: () => null,
                Link: () => null,
                setLayoutProps: (props) => {
                    layoutProps = props;
                },
                usePage: () => ({
                    props: {
                        auth: {
                            user: { id: 50, agency_id: 9 },
                            roles: [],
                            permissions: [],
                        },
                    },
                }),
            },
            react: {
                useState(initial) {
                    selectedState += 1;
                    return [initial, () => {}];
                },
            },
            '@/components/dashboard/application-actions': {
                RejectApplicationDialog: () => null,
                useApplicationStageTransition(only, id) {
                    transitionCalls.push([only, id]);
                    return {
                        processing: false,
                        proceed: () => {},
                        reject: () => {},
                    };
                },
                useAutoReviewOnOpen(id, eligible) {
                    autoReviewCalls.push([id, eligible]);
                },
            },
            '@/data/job-attributes': {
                CONTRACT_LABELS: {},
                EDUCATION_LABELS: {},
            },
            '@/data/job-questions': {
                getQuestionAnswerType: () => ({ label: 'Short answer' }),
            },
            '@/lib/application-utils': {
                elapsedSince: () => 'Applied today',
            },
            '@/lib/utils': {
                cn: (...values) => values.filter(Boolean).join(' '),
            },
            '@/routes/dashboard': {
                applications: () => ({ url: '/dashboard/applications' }),
            },
            '@/types/applicant-profile': { SKILL_LEVEL_DOTS: {} },
            '@/types/dashboard-application': loadModule(
                'resources/js/types/dashboard-application.ts',
            ),
        },
    );
    const application = {
        id: 7,
        stage: 'shortlisted',
        submitted_at: '2026-10-01T09:00:00.000Z',
        cover_letter: null,
        expected_monthly_salary: null,
        availability: null,
        applicant: {
            id: 1,
            name: 'Maria Santos',
            initials: 'MS',
            email: 'maria@example.com',
            phone: null,
            headline: null,
            location: null,
            pathway: null,
        },
        job: {
            id: 3,
            title: 'Welder',
            employer: null,
            agency: null,
            pathway: null,
            location: null,
            salary: 'PHP 30,000',
            salary_currency: 'PHP',
            category: null,
            sub_category: null,
            posting_type: 'joborder',
            job_order_number: null,
            contract_type: null,
            vacancies: 2,
            education: null,
            gender_requirement: null,
            min_experience_years: null,
            max_experience_years: null,
            closing_date: null,
            posted_at: null,
            other_requirements: null,
            job_description: null,
            required_documents: [],
            application_instructions: null,
            contact_person_name: null,
            contact_email: null,
            contact_phone: null,
            status: 'active',
            is_urgent: false,
            posted_by_user_id: 50,
            agency_id: 9,
            poster_is_admin: false,
            languages: [],
        },
        questions: [],
        documents: [],
        resume_document_id: null,
        history: [],
        interviews: [],
        available_transitions: ['proceed', 'reject'],
        can_proceed: true,
        next_stage: 'for_interview',
        can_reject: true,
        can_manage: true,
    };

    ShowApplication({});
    assert.deepEqual(transitionCalls[0], [['application'], 0]);
    assert.deepEqual(autoReviewCalls[0], [0, false]);
    assert.equal(layoutProps.breadcrumbs[1].title, 'Application not found');

    ShowApplication({ application });
    assert.deepEqual(transitionCalls[1], [['application'], 7]);
    assert.deepEqual(autoReviewCalls[1], [7, false]);
    assert.equal(selectedState, 6);
    assert.deepEqual(layoutProps.breadcrumbs, [
        { title: 'Applications', href: { url: '/dashboard/applications' } },
        { title: 'Maria Santos', href: '#' },
    ]);
});
