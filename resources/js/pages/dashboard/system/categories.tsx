import { Head, router } from '@inertiajs/react';
import type { Page } from '@inertiajs/core';
import {
    Archive,
    ChevronLeft,
    FolderTree,
    Pencil,
    SearchX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import {
    ArchivedRow,
    ArchivedSection,
    CategoryRow,
    InlineAddRow,
    SearchBox,
    SubcategoryRow,
} from '@/components/system/category-rows';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import * as systemRoutes from '@/routes/dashboard/system';
import * as categoryRoutes from '@/routes/dashboard/system/categories';
import * as subcategoryRoutes from '@/routes/dashboard/system/subcategories';
import type { Pathway } from '@/types/agency';
import type { SystemCategory } from '@/types/system-category';
import { Button } from '@/components/ui/button';
import { useUrlState } from '@/hooks/use-url-state';
import { cn } from '@/lib/utils';

/**
 * Categories and subcategories: renamed inline and archived, never deleted.
 * The two panes are linked: the left selects a category and the right shows
 * its subcategories. A phone shows one pane at a time.
 */

type PaneMode = 'category' | 'subcategory';

/** Ids repeat between the two tables, so an open row is named by both. */
type RowRef = { mode: PaneMode; id: number };

type PageProps = { categories: SystemCategory[] };

function labelForPathway(pathway: Pathway): string {
    return pathway === 'landbased' ? 'Land-based' : 'Sea-based';
}

export default function SystemCategories({
    categories: allCategories,
}: PageProps) {
    const [pathway, setPathway] = useUrlState<Pathway>('pathway', 'landbased');
    const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
        null,
    );
    const [detailOpen, setDetailOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [addingTo, setAddingTo] = useState<PaneMode | null>(null);
    const [draftName, setDraftName] = useState('');
    const [draftError, setDraftError] = useState<string | null>(null);
    const [editing, setEditing] = useState<RowRef | null>(null);
    const [editName, setEditName] = useState('');
    const [editError, setEditError] = useState<string | null>(null);
    const [restoreError, setRestoreError] = useState<
        (RowRef & { message: string }) | null
    >(null);
    const [showArchived, setShowArchived] = useState(false);
    const [search, setSearch] = useUrlState('q', '');
    const [archiving, setArchiving] = useState<
        (RowRef & { name: string; usage: number }) | null
    >(null);

    const draftInputRef = useRef<HTMLInputElement>(null);
    const backButtonRef = useRef<HTMLButtonElement>(null);

    const categories = allCategories.filter(
        (category) => category.pathway === pathway,
    );
    const activeCategories = categories.filter((c) => !c.archived);
    const archivedCategories = categories.filter((c) => c.archived);

    // Fall back to the first category when the selected one leaves the pane,
    // so the right-hand pane is never pointing at nothing.
    const selectedCategory =
        activeCategories.find(
            (category) => category.id === selectedCategoryId,
        ) ??
        activeCategories[0] ??
        null;

    const subcategories = selectedCategory?.subcategories ?? [];
    const activeSubcategories = subcategories.filter((s) => !s.archived);
    const archivedSubcategories = subcategories.filter((s) => s.archived);

    const needle = search.trim().toLowerCase();
    const filteredActiveSubcategories = activeSubcategories.filter(
        (subcategory) => subcategory.name.toLowerCase().includes(needle),
    );

    useEffect(() => {
        if (addingTo !== null) {
            draftInputRef.current?.focus();
        }
    }, [addingTo]);

    // On a phone the tapped row disappears, so focus follows to the open pane.
    useEffect(() => {
        if (detailOpen) {
            backButtonRef.current?.focus();
        }
    }, [detailOpen]);

    function send(
        route: { url: string; method: 'post' | 'put' },
        data: Record<string, string>,
        onSuccess: (page: Page) => void,
        onError: (message: string) => void,
    ) {
        if (saving) {
            return;
        }

        router.visit(route.url, {
            method: route.method,
            data,
            preserveScroll: true,
            preserveState: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
            onSuccess,
            onError: (errors) =>
                onError(
                    Object.values(errors)[0] ?? 'That didn’t save. Try again.',
                ),
        });
    }

    function startAdd(mode: PaneMode) {
        setAddingTo(mode);
        setDraftName('');
        setDraftError(null);
        cancelEdit();
    }

    function cancelAdd() {
        setAddingTo(null);
        setDraftName('');
        setDraftError(null);
    }

    function commitAdd(mode: PaneMode) {
        const name = draftName.trim();

        if (name === '') {
            setDraftError('Enter a name.');
            return;
        }

        if (mode === 'category') {
            const known = new Set(allCategories.map((category) => category.id));

            send(
                categoryRoutes.store(),
                { pathway, name },
                (page) => {
                    const added = (
                        page.props as unknown as PageProps
                    ).categories.find((category) => !known.has(category.id));

                    setSelectedCategoryId(added?.id ?? null);
                    cancelAdd();
                },
                setDraftError,
            );
        } else if (selectedCategory) {
            send(
                subcategoryRoutes.store(selectedCategory.id),
                { name },
                cancelAdd,
                setDraftError,
            );
        }
    }

    function startEdit(mode: PaneMode, id: number, current: string) {
        setEditing({ mode, id });
        setEditName(current);
        setEditError(null);
        cancelAdd();
    }

    function cancelEdit() {
        setEditing(null);
        setEditName('');
        setEditError(null);
    }

    function commitEdit(mode: PaneMode, id: number, original: string) {
        const name = editName.trim();

        if (name === '') {
            setEditError('Enter a name.');
            return;
        }

        if (name === original) {
            cancelEdit();
            return;
        }

        send(
            mode === 'category'
                ? categoryRoutes.update(id)
                : subcategoryRoutes.update(id),
            { name },
            cancelEdit,
            setEditError,
        );
    }

    function archive({ mode, id }: RowRef) {
        send(
            mode === 'category'
                ? categoryRoutes.archive(id)
                : subcategoryRoutes.archive(id),
            {},
            () => {
                setArchiving(null);

                if (mode === 'category') {
                    setDetailOpen(false);
                }
            },
            (message) => toast.error(message),
        );
    }

    function restore(mode: PaneMode, id: number) {
        setRestoreError(null);
        send(
            mode === 'category'
                ? categoryRoutes.restore(id)
                : subcategoryRoutes.restore(id),
            {},
            () => undefined,
            (message) => setRestoreError({ mode, id, message }),
        );
    }

    const isRow = (row: RowRef | null, mode: PaneMode, id: number) =>
        row?.mode === mode && row.id === id;

    return (
        <>
            <Head title="Categories" />

            <DashboardPage>
                <PageHeader
                    title="Categories"
                    subtitle="The job categories and sub-categories Agencies file their job posts under, split by pathway."
                    data-testid="header-categories"
                />

                <div className="flex flex-wrap items-center gap-4">
                    <SegmentedControl<Pathway>
                        value={pathway}
                        onValueChange={(next) => {
                            setPathway(next);
                            setSelectedCategoryId(null);
                            setDetailOpen(false);
                            cancelAdd();
                            cancelEdit();
                        }}
                        options={[
                            { value: 'landbased', label: 'Land-based' },
                            { value: 'seabased', label: 'Sea-based' },
                        ]}
                        aria-label="Pathway"
                        data-testid="segmented-pathway"
                    />
                    <span className="text-sm text-[#5D7180]">
                        {labelForPathway(pathway)} · {activeCategories.length}{' '}
                        {activeCategories.length === 1
                            ? 'category'
                            : 'categories'}
                    </span>
                </div>

                <div className="grid items-start gap-5 lg:grid-cols-2">
                    {/* ---------- Left pane: categories ---------- */}
                    <section
                        className={cn(
                            'overflow-hidden rounded-[10px] border border-[#DBE3E5] bg-white',
                            detailOpen && selectedCategory && 'max-lg:hidden',
                        )}
                        data-testid="pane-categories"
                    >
                        <header className="flex items-center gap-3 border-b border-[#DBE3E5] p-4">
                            <h2 className="text-[17px] font-semibold text-[#102A43]">
                                Categories
                            </h2>
                            <Button
                                variant="primary"
                                size="md"
                                className="ml-auto"
                                type="button"
                                onClick={() => startAdd('category')}
                                data-testid="button-category-add"
                            >
                                + Add category
                            </Button>
                        </header>

                        {addingTo === 'category' && (
                            <div className="border-b border-[#E3E9EC] p-4">
                                <InlineAddRow
                                    ref={draftInputRef}
                                    label="Category name"
                                    value={draftName}
                                    error={draftError}
                                    saving={saving}
                                    onChange={setDraftName}
                                    onSave={() => commitAdd('category')}
                                    onCancel={cancelAdd}
                                />
                            </div>
                        )}

                        <ul>
                            {activeCategories.map((category) => (
                                <CategoryRow
                                    key={category.id}
                                    category={category}
                                    selected={
                                        selectedCategory?.id === category.id
                                    }
                                    editing={isRow(
                                        editing,
                                        'category',
                                        category.id,
                                    )}
                                    editName={editName}
                                    editError={editError}
                                    saving={saving}
                                    onSelect={() => {
                                        setSelectedCategoryId(category.id);
                                        setDetailOpen(true);
                                        cancelAdd();
                                        cancelEdit();
                                    }}
                                    onStartEdit={() =>
                                        startEdit(
                                            'category',
                                            category.id,
                                            category.name,
                                        )
                                    }
                                    onEditChange={setEditName}
                                    onCommitEdit={() =>
                                        commitEdit(
                                            'category',
                                            category.id,
                                            category.name,
                                        )
                                    }
                                    onCancelEdit={cancelEdit}
                                />
                            ))}
                        </ul>

                        {activeCategories.length === 0 && (
                            <div className="p-4">
                                <DashboardEmptyState
                                    icon={FolderTree}
                                    title={`No ${labelForPathway(pathway)} categories yet`}
                                    message="Add the first category to start grouping job posts."
                                />
                            </div>
                        )}

                        {archivedCategories.length > 0 && (
                            <ArchivedSection
                                count={archivedCategories.length}
                                open={showArchived}
                                onToggle={() =>
                                    setShowArchived((current) => !current)
                                }
                            >
                                <ul className="flex flex-col gap-1.5">
                                    {archivedCategories.map((category) => (
                                        <ArchivedRow
                                            key={category.id}
                                            name={category.name}
                                            usage={category.job_posts_count}
                                            saving={saving}
                                            error={
                                                isRow(
                                                    restoreError,
                                                    'category',
                                                    category.id,
                                                )
                                                    ? restoreError?.message
                                                    : null
                                            }
                                            onRestore={() =>
                                                restore('category', category.id)
                                            }
                                        />
                                    ))}
                                </ul>
                            </ArchivedSection>
                        )}
                    </section>

                    {/* ---------- Right pane: subcategories ---------- */}
                    <section
                        className={cn(
                            'overflow-hidden rounded-[10px] border border-[#DBE3E5] bg-white',
                            !(detailOpen && selectedCategory) &&
                                'max-lg:hidden',
                        )}
                        data-testid="pane-subcategories"
                    >
                        {selectedCategory ? (
                            <>
                                <Button
                                    ref={backButtonRef}
                                    variant="ghost"
                                    size="md"
                                    type="button"
                                    className="m-2 px-2 lg:hidden"
                                    onClick={() => {
                                        setDetailOpen(false);
                                        cancelAdd();
                                        cancelEdit();
                                    }}
                                    data-testid="button-back-to-categories"
                                >
                                    <ChevronLeft aria-hidden="true" />
                                    All categories
                                </Button>
                                <header className="flex flex-wrap items-center gap-3 border-b border-[#DBE3E5] p-4">
                                    <div className="min-w-0 flex-[1_1_200px]">
                                        <h2 className="text-[17px] font-semibold text-[#102A43]">
                                            {selectedCategory.name}
                                        </h2>
                                        <span className="text-sm text-[#5D7180]">
                                            Sub-categories (
                                            {activeSubcategories.length})
                                        </span>
                                    </div>
                                    <Button
                                        variant="secondary"
                                        size="icon"
                                        type="button"
                                        aria-label="Rename category"
                                        title="Rename category"
                                        onClick={() => {
                                            startEdit(
                                                'category',
                                                selectedCategory.id,
                                                selectedCategory.name,
                                            );
                                            // The name is edited in its row, which a phone hides here.
                                            setDetailOpen(false);
                                        }}
                                        data-testid="button-category-rename"
                                    >
                                        <Pencil
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="icon"
                                        type="button"
                                        aria-label="Archive category"
                                        title="Archive category"
                                        onClick={() =>
                                            setArchiving({
                                                mode: 'category',
                                                id: selectedCategory.id,
                                                name: selectedCategory.name,
                                                usage: selectedCategory.job_posts_count,
                                            })
                                        }
                                        data-testid="button-category-archive"
                                    >
                                        <Archive
                                            className="size-4"
                                            strokeWidth={1.8}
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </header>

                                <div className="flex gap-2 border-b border-[#DBE3E5] p-4">
                                    <SearchBox
                                        value={search}
                                        onChange={setSearch}
                                        label="Search sub-categories"
                                    />
                                    <Button
                                        variant="secondary"
                                        size="md"
                                        className="shrink-0"
                                        type="button"
                                        onClick={() => startAdd('subcategory')}
                                        data-testid="button-pane-subcategory-add"
                                    >
                                        + Add
                                    </Button>
                                </div>

                                {addingTo === 'subcategory' && (
                                    <div className="border-b border-[#E3E9EC] p-4">
                                        <InlineAddRow
                                            ref={draftInputRef}
                                            label="Sub-category name"
                                            value={draftName}
                                            error={draftError}
                                            saving={saving}
                                            onChange={setDraftName}
                                            onSave={() =>
                                                commitAdd('subcategory')
                                            }
                                            onCancel={cancelAdd}
                                        />
                                    </div>
                                )}

                                <ul>
                                    {filteredActiveSubcategories.map(
                                        (subcategory) => (
                                            <SubcategoryRow
                                                key={subcategory.id}
                                                subcategory={subcategory}
                                                editing={isRow(
                                                    editing,
                                                    'subcategory',
                                                    subcategory.id,
                                                )}
                                                editName={editName}
                                                editError={editError}
                                                saving={saving}
                                                onStartEdit={() =>
                                                    startEdit(
                                                        'subcategory',
                                                        subcategory.id,
                                                        subcategory.name,
                                                    )
                                                }
                                                onEditChange={setEditName}
                                                onCommitEdit={() =>
                                                    commitEdit(
                                                        'subcategory',
                                                        subcategory.id,
                                                        subcategory.name,
                                                    )
                                                }
                                                onCancelEdit={cancelEdit}
                                                onArchive={() =>
                                                    setArchiving({
                                                        mode: 'subcategory',
                                                        id: subcategory.id,
                                                        name: subcategory.name,
                                                        usage: subcategory.job_posts_count,
                                                    })
                                                }
                                            />
                                        ),
                                    )}
                                </ul>

                                {filteredActiveSubcategories.length === 0 && (
                                    <div className="p-4">
                                        <DashboardEmptyState
                                            icon={
                                                search.trim()
                                                    ? SearchX
                                                    : FolderTree
                                            }
                                            title={
                                                search.trim()
                                                    ? 'No matching sub-categories'
                                                    : 'No sub-categories yet'
                                            }
                                            message={
                                                search.trim()
                                                    ? 'Clear the search to see every sub-category of this category.'
                                                    : 'Add the first sub-category job posts will be filed under.'
                                            }
                                            onReset={
                                                search.trim()
                                                    ? () => setSearch('')
                                                    : undefined
                                            }
                                        />
                                    </div>
                                )}

                                {archivedSubcategories.length > 0 && (
                                    <ArchivedSection
                                        count={archivedSubcategories.length}
                                        open={showArchived}
                                        onToggle={() =>
                                            setShowArchived(
                                                (current) => !current,
                                            )
                                        }
                                    >
                                        <ul className="flex flex-col gap-1.5">
                                            {archivedSubcategories.map(
                                                (subcategory) => (
                                                    <ArchivedRow
                                                        key={subcategory.id}
                                                        name={subcategory.name}
                                                        usage={
                                                            subcategory.job_posts_count
                                                        }
                                                        saving={saving}
                                                        error={
                                                            isRow(
                                                                restoreError,
                                                                'subcategory',
                                                                subcategory.id,
                                                            )
                                                                ? restoreError?.message
                                                                : null
                                                        }
                                                        onRestore={() =>
                                                            restore(
                                                                'subcategory',
                                                                subcategory.id,
                                                            )
                                                        }
                                                    />
                                                ),
                                            )}
                                        </ul>
                                    </ArchivedSection>
                                )}
                            </>
                        ) : (
                            <div className="p-4">
                                <DashboardEmptyState
                                    icon={FolderTree}
                                    title="Pick a category"
                                    message="Choose a category on the left to see and edit its sub-categories."
                                />
                            </div>
                        )}
                    </section>
                </div>
            </DashboardPage>

            <ConfirmDialog
                open={archiving !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setArchiving(null);
                    }
                }}
                title={`Archive ${archiving?.mode === 'subcategory' ? 'sub-category' : 'category'}?`}
                description={`“${archiving?.name ?? ''}” can no longer be picked for new job posts.`}
                consequences={[
                    ...(archiving?.usage
                        ? [
                              `${archiving.usage} job ${archiving.usage === 1 ? 'post still uses' : 'posts still use'} it. It stays on ${archiving.usage === 1 ? 'that post' : 'those posts'}.`,
                          ]
                        : ['No job posts use it yet.']),
                    ...(archiving?.mode === 'category'
                        ? ['Its sub-categories can’t be picked either.']
                        : []),
                    'You can restore it at any time.',
                ]}
                confirmLabel="Archive"
                destructive
                data-testid="confirm-category-archive"
                busy={saving}
                onConfirm={() => {
                    if (archiving) {
                        archive(archiving);
                    }
                }}
            />
        </>
    );
}

SystemCategories.layout = {
    breadcrumbs: [
        {
            title: 'Categories',
            href: systemRoutes.categories(),
        },
    ],
};
