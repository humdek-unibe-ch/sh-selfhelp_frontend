/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
    Alert,
    Badge,
    Button,
    Group,
    Loader,
    NumberInput,
    Paper,
    Select,
    Stack,
    Switch,
    Tabs,
    Text,
    Tooltip,
} from '@mantine/core';
import {
    AdminNavigationApi,
    type IAdminNavigationMenuItem,
    type IAdminNavigationOverview,
} from '../../../../api/admin/navigation.api';
import { REACT_QUERY_CONFIG } from '../../../../config/react-query.config';
import { patchNavigationOverview, schedulePublicNavigationRefresh } from '../../../../utils/admin-navigation-cache.utils';
import { useAdminPages } from '../../../../hooks/useAdminPages';
import { useLanguageContext } from '../../contexts/LanguageContext';
import { useCanCreatePages, useCanExportNavigation, useCanImportNavigation, useCanUpdateNavigation } from '../../../../hooks/usePermissionChecks';
import { CreatePageModal } from '../pages/create-page/CreatePage';
import { type IAdminPage } from '../../../../types/responses/admin/admin.types';
import {
    WEB_FOOTER_PRESET_OPTIONS,
    WEB_HEADER_PRESET_OPTIONS,
    isDoubleWebHeaderPreset,
    resolveWebFooterPreset,
    resolveWebHeaderPreset,
    type TNavigationChildrenNavMode,
} from '@selfhelp/shared';
import { PageHeader } from '../../shared/common/PageHeader';
import {
    MENU_TABS,
    navigationTabFromSearchParam,
    type TMenuKey,
    type TNavigationTab,
} from './navigation-builder.constants';
import {
    buildPageLookup,
    buildResolvedLabelByItemId,
    flattenPreviewItems,
    getMenuItemDisplay,
    getRootItemLimitState,
    nestStoredMenuItems,
} from './navigation-builder.utils';
import { NavigationSettingsPanel } from './NavigationSettingsPanel';
import { NavigationExportImportPanel } from './NavigationExportImportPanel';
import { NavigationMenuItemsList } from './NavigationMenuItemsList';
import { NavigationStructuralPreview } from './NavigationStructuralPreview';
import { AddMenuItemModal, EditMenuItemModal } from './NavigationItemModals';
import { HistoryActionIcon, RevisionHistoryModal } from '../../shared/history';

/** Option shape shared by both preset catalogs (label + explanatory blurb). */
interface IPresetSelectOption {
    value: string;
    label: string;
    description?: string;
}

/** Two-line preset option: name plus its description underneath. */
function renderPresetOption(
    options: readonly IPresetSelectOption[],
): (input: { option: { value: string; label: string } }) => React.ReactNode {
    return function PresetOptionRow({ option }) {
        const preset = options.find((candidate) => candidate.value === option.value);
        return (
            <Stack gap={2}>
                <Text size="sm">{option.label}</Text>
                {preset?.description ? (
                    <Text size="xs" c="dimmed">{preset.description}</Text>
                ) : null}
            </Stack>
        );
    };
}

interface INavigationPrefill {
    menuKey: TMenuKey;
    parentItemId?: number | null;
    parentPage?: IAdminPage | null;
}

function buildNavigationUrl(pathname: string, tab: TNavigationTab, itemId?: number | null): string {
    const params = new URLSearchParams();
    params.set('menu', tab);
    if (itemId) {
        params.set('item', String(itemId));
    }
    return `${pathname}?${params.toString()}`;
}

function maxRootItemsHint(menuKey: TMenuKey): string {
    if (menuKey === 'web_header') {
        return 'Blank = unlimited. Recommended: 8';
    }
    if (menuKey === 'mobile_bottom_tabs') {
        return 'Blank = unlimited. Recommended: 5';
    }
    return 'Blank = unlimited. Unlimited is fine';
}

/** Draft-aware Max root items control — Mantine NumberInput needs local state while focused. */
function MaxRootItemsInput({
    menuKey,
    itemLimit,
    disabled,
    onCommit,
}: {
    menuKey: TMenuKey;
    itemLimit: number | null;
    disabled: boolean;
    onCommit: (next: number | null) => void;
}): React.ReactElement {
    const [draft, setDraft] = useState<number | ''>(itemLimit ?? '');
    const [prevItemLimit, setPrevItemLimit] = useState(itemLimit);

    // Sync draft when the committed prop changes (e.g. after save or tab switch).
    // Adjust during render instead of an effect — avoids cascading renders.
    if (itemLimit !== prevItemLimit) {
        setPrevItemLimit(itemLimit);
        setDraft(itemLimit ?? '');
    }

    return (
        <NumberInput
            w={200}
            label="Max root items"
            description={maxRootItemsHint(menuKey)}
            inputWrapperOrder={['label', 'input', 'description']}
            min={1}
            max={50}
            allowDecimal={false}
            allowNegative={false}
            clampBehavior="blur"
            value={draft}
            disabled={disabled}
            onChange={(value) => {
                if (value === '' || value === undefined || value === null) {
                    setDraft('');
                    return;
                }
                const numeric = typeof value === 'number' ? value : Number(value);
                if (Number.isFinite(numeric)) {
                    setDraft(numeric);
                }
            }}
            onBlur={() => {
                const next = draft === '' ? null : draft;
                if (next !== null && (!Number.isInteger(next) || next < 1 || next > 50)) {
                    setDraft(itemLimit ?? '');
                    return;
                }
                if (next === itemLimit) {
                    return;
                }
                onCommit(next);
            }}
        />
    );
}

export function NavigationBuilderPage(): React.ReactElement {
    const queryClient = useQueryClient();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { currentLanguageId } = useLanguageContext();
    const canUpdateNavigation = useCanUpdateNavigation();
    // Creating a page is its own right (`admin.page.create`), not part of changing a menu.
    const canCreatePages = useCanCreatePages();
    const canExportNavigation = useCanExportNavigation();
    const canImportNavigation = useCanImportNavigation();
    const showExportImportTab = canExportNavigation || canImportNavigation;
    const { pages } = useAdminPages();

    const menuParam = searchParams.get('menu');
    const activeTab = navigationTabFromSearchParam(menuParam);
    const highlightedItemId = Number(searchParams.get('item') || 0) || null;

    const [addOpen, setAddOpen] = useState(false);
    const [addParentItemId, setAddParentItemId] = useState<number | null>(null);
    const [addParentItemLabel, setAddParentItemLabel] = useState<string | null>(null);
    const [manualEditItem, setManualEditItem] = useState<IAdminNavigationMenuItem | null>(null);
    const [menuHistoryOf, setMenuHistoryOf] = useState<{ key: string; label: string } | null>(null);
    const [createPageOpen, setCreatePageOpen] = useState(false);
    const [createPrefill, setCreatePrefill] = useState<INavigationPrefill | null>(null);

    const activeMenu: TMenuKey = activeTab === 'settings' || activeTab === 'export_import'
        ? 'web_header'
        : activeTab;

    const replaceTabInUrl = useCallback((tab: TNavigationTab, itemId?: number | null) => {
        router.replace(buildNavigationUrl(pathname, tab, itemId), { scroll: false });
    }, [pathname, router]);

    useEffect(() => {
        if (!searchParams.get('menu')) {
            replaceTabInUrl('web_header');
        }
    }, [replaceTabInUrl, searchParams]);

    const { data, isLoading, error } = useQuery({
        queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_NAVIGATION_OVERVIEW,
        queryFn: () => AdminNavigationApi.getOverview(),
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.ADMIN_PAGES.staleTime,
    });

    const previewQuery = useQuery({
        queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_NAVIGATION_PREVIEW(activeMenu, currentLanguageId),
        queryFn: () => AdminNavigationApi.getMenuPreview(activeMenu, currentLanguageId),
        enabled: currentLanguageId > 0 && activeTab !== 'settings' && activeTab !== 'export_import',
    });

    const refreshBuilderPreview = () => {
        void queryClient.invalidateQueries({
            queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_NAVIGATION_PREVIEW(activeMenu, currentLanguageId),
        });
    };

    const refreshBuilderFully = (options?: { pages?: boolean; publicNav?: boolean }) => {
        if (options?.publicNav) {
            // Already covers the overview, every preview and the pages list.
            schedulePublicNavigationRefresh(queryClient);
            return;
        }
        void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_NAVIGATION_OVERVIEW });
        refreshBuilderPreview();
        if (options?.pages) {
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PAGES });
        }
    };

    const applyOverviewPatch = (
        patcher: (current: IAdminNavigationOverview) => IAdminNavigationOverview,
    ) => {
        patchNavigationOverview(queryClient, patcher);
    };

    const deleteMutation = useMutation({
        mutationFn: (itemId: number) => AdminNavigationApi.deleteMenuItem(itemId),
        onSuccess: () => refreshBuilderFully({ pages: true, publicNav: true }),
    });

    const reorderMutation = useMutation({
        mutationFn: (order: Array<{ item_id: number; position: number; parent_item_id?: number | null; layer?: 'top' | null }>) =>
            AdminNavigationApi.reorderMenuItems(activeMenu, order),
        onMutate: (order) => {
            const positionById = new Map(order.map((row) => [row.item_id, row]));
            applyOverviewPatch((current) => {
                const menu = current.menus[activeMenu];
                if (!menu) {
                    return current;
                }
                const items = menu.items.map((item) => {
                    const patch = positionById.get(item.id);
                    if (!patch) {
                        return item;
                    }
                    return {
                        ...item,
                        position: patch.position,
                        parent_item_id: patch.parent_item_id ?? item.parent_item_id,
                        layer: 'layer' in patch ? patch.layer ?? null : item.layer,
                    };
                });
                return {
                    ...current,
                    menus: {
                        ...current.menus,
                        [activeMenu]: { ...menu, items },
                    },
                };
            });
        },
        onSettled: () => {
            refreshBuilderPreview();
            schedulePublicNavigationRefresh(queryClient);
        },
    });

    const menuDefinitionMutation = useMutation({
        mutationFn: ({ menuKey, payload }: {
            menuKey: TMenuKey;
            payload: {
                preset?: string;
                item_limit?: number | null;
                children_nav?: TNavigationChildrenNavMode | null;
                show_breadcrumbs?: boolean;
                show_pager?: boolean;
            };
        }) => AdminNavigationApi.updateMenuDefinition(menuKey, payload),
        onMutate: ({ menuKey, payload }) => {
            applyOverviewPatch((current) => {
                const menu = current.menus[menuKey];
                if (!menu) {
                    return current;
                }
                return {
                    ...current,
                    menus: {
                        ...current.menus,
                        [menuKey]: { ...menu, ...payload },
                    },
                };
            });
        },
        onSettled: () => {
            refreshBuilderPreview();
            schedulePublicNavigationRefresh(queryClient);
        },
    });

    const settingsMutation = useMutation({
        mutationFn: (payload: Record<string, unknown>) => AdminNavigationApi.updateSettings(payload),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_NAVIGATION_OVERVIEW,
            });
            schedulePublicNavigationRefresh(queryClient);
        },
    });

    const pageById = useMemo(() => buildPageLookup(pages), [pages]);

    const urlEditItem = useMemo(() => {
        if (!highlightedItemId || !data?.menus[activeMenu]?.items?.length) {
            return null;
        }
        return data.menus[activeMenu]?.items.find((item) => item.id === highlightedItemId) ?? null;
    }, [highlightedItemId, data, activeMenu]);

    const editItem = manualEditItem ?? urlEditItem;

    if (isLoading) {
        return <Loader />;
    }

    if (error || !data) {
        return (
            <Alert color="red" title="Navigation">
                Failed to load navigation menus.
            </Alert>
        );
    }

    const menu = data.menus[activeMenu];
    const items = menu?.items ?? [];
    const { atLimit: atRootItemLimit, blockedReason: rootAddBlockedReason } = getRootItemLimitState(
        items,
        menu?.item_limit,
    );
    const previewItems = flattenPreviewItems(
        (previewQuery.data?.resolved?.items as Array<Record<string, unknown>> | undefined) ?? [],
    );
    const resolvedLabelByItemId = buildResolvedLabelByItemId(previewItems);

    const openAddExistingChild = (parentItem: IAdminNavigationMenuItem) => {
        const display = getMenuItemDisplay(parentItem, pageById, resolvedLabelByItemId);
        setAddParentItemId(parentItem.id);
        setAddParentItemLabel(display.primary);
        setAddOpen(true);
    };

    const openCreatePageHere = (parentItem?: IAdminNavigationMenuItem) => {
        const parentPage = parentItem?.page_id
            ? ({ id_pages: parentItem.page_id } as IAdminPage)
            : null;
        setCreatePrefill({
            menuKey: activeMenu,
            parentItemId: parentItem?.id ?? null,
            parentPage,
        });
        setCreatePageOpen(true);
    };

    const handleTabChange = (value: string | null) => {
        const nextTab = navigationTabFromSearchParam(value);
        replaceTabInUrl(nextTab);
    };

    return (
        <Stack gap="md">
            <PageHeader
                title="Navigation"
                subtitle="Manage public menus, preview resolved trees, and configure startup/search behaviour."
            >
                {canUpdateNavigation ? (
                    <Tooltip
                        label={rootAddBlockedReason}
                        multiline
                        w={280}
                        disabled={rootAddBlockedReason === null}
                        events={{ hover: true, focus: true, touch: true }}
                    >
                        {/* `data-disabled` rather than `disabled`: the buttons stay
                            hoverable and focusable, so the tooltip explaining the
                            limit is reachable by pointer and keyboard alike. */}
                        <Group gap="sm">
                            <Button
                                data-disabled={atRootItemLimit || undefined}
                                aria-disabled={atRootItemLimit}
                                onClick={(event) => {
                                    if (atRootItemLimit) {
                                        event.preventDefault();
                                        return;
                                    }
                                    setAddParentItemId(null);
                                    setAddParentItemLabel(null);
                                    setAddOpen(true);
                                }}
                            >
                                Add existing page
                            </Button>
                            {canCreatePages ? (
                                <Button
                                    variant="light"
                                    data-disabled={atRootItemLimit || undefined}
                                    aria-disabled={atRootItemLimit}
                                    onClick={(event) => {
                                        if (atRootItemLimit) {
                                            event.preventDefault();
                                            return;
                                        }
                                        openCreatePageHere();
                                    }}
                                >
                                    Create page here
                                </Button>
                            ) : null}
                        </Group>
                    </Tooltip>
                ) : (
                    <Text size="sm" c="dimmed">Read-only — you can preview menus but cannot edit them.</Text>
                )}
            </PageHeader>

            <Tabs value={activeTab} onChange={handleTabChange} keepMounted={false}>
                <Tabs.List>
                    {MENU_TABS.map((tab) => (
                        <Tabs.Tab key={tab.key} value={tab.key}>{tab.label}</Tabs.Tab>
                    ))}
                    <Tabs.Tab value="settings">Settings</Tabs.Tab>
                    {showExportImportTab ? (
                        <Tabs.Tab value="export_import">Export / import</Tabs.Tab>
                    ) : null}
                </Tabs.List>

                {MENU_TABS.map((tab) => {
                    const tabMenu = data.menus[tab.key];
                    const tabItems = tabMenu?.items ?? [];
                    const tabNestedItems = nestStoredMenuItems(tabItems);
                    const isActiveMenuTab = activeTab === tab.key;
                    const {
                        count: rootItemCount,
                        limit: itemLimit,
                        atLimit: atItemLimit,
                        overLimit: overItemLimit,
                    } = getRootItemLimitState(tabItems, tabMenu?.item_limit);
                    const headerPreset = tab.key === 'web_header' ? resolveWebHeaderPreset(tabMenu?.preset) : null;
                    const headerLayerMode = tab.key === 'web_header' && isDoubleWebHeaderPreset(headerPreset);
                    const topLayerCount = tab.key === 'web_header'
                        ? tabItems.filter((item) => item.layer === 'top').length
                        : 0;
                    const footerPreset = tab.key === 'web_footer' ? resolveWebFooterPreset(tabMenu?.preset) : null;

                    return (
                        <Tabs.Panel key={tab.key} value={tab.key} pt="md">
                            <Stack gap="md">
                                <Paper withBorder radius="md" p="md">
                                    <Group justify="space-between" align="flex-start" wrap="wrap">
                                        <div>
                                            <Group gap={4}>
                                                <Text fw={600}>{tab.label}</Text>
                                                <HistoryActionIcon itemLabel={tab.label} onOpen={() => setMenuHistoryOf({ key: tab.key, label: tab.label })} />
                                            </Group>
                                            <Group gap="xs">
                                                <Text size="sm" c="dimmed">
                                                    {tabItems.length} stored item{tabItems.length === 1 ? '' : 's'}
                                                </Text>
                                                {itemLimit !== null ? (
                                                    <Badge
                                                        variant="light"
                                                        color={atItemLimit ? 'orange' : 'gray'}
                                                        title={overItemLimit
                                                            ? 'Extra root items stay stored but are not shown; only the first ones up to the limit render. Raise Max root items to show more.'
                                                            : atItemLimit
                                                                ? 'This menu is full — remove a root item, nest under an existing one, or raise Max root items.'
                                                                : 'Root items rendered by this menu.'}
                                                    >
                                                        {rootItemCount} / {itemLimit} root items
                                                        {overItemLimit ? ' (over limit)' : ''}
                                                    </Badge>
                                                ) : null}
                                            </Group>
                                        </div>
                                        <Group gap="lg" align="flex-start" wrap="wrap">
                                            {tab.key === 'web_header' ? (
                                                <>
                                                    <Select
                                                        w={220}
                                                        label="Header preset"
                                                        description="Row layout and panel style"
                                                        inputWrapperOrder={['label', 'input', 'description']}
                                                        data={WEB_HEADER_PRESET_OPTIONS.map((opt) => ({
                                                            value: opt.value,
                                                            label: opt.label,
                                                        }))}
                                                        renderOption={renderPresetOption(WEB_HEADER_PRESET_OPTIONS)}
                                                        value={headerPreset}
                                                        disabled={!canUpdateNavigation}
                                                        onChange={(value) => {
                                                            if (value) menuDefinitionMutation.mutate({ menuKey: 'web_header', payload: { preset: value } });
                                                        }}
                                                    />
                                                    <Select
                                                        w={220}
                                                        label="Child pages navigation"
                                                        description="Default for pages with children"
                                                        inputWrapperOrder={['label', 'input', 'description']}
                                                        data={[
                                                            { value: 'sidebar', label: 'Left sidebar' },
                                                            { value: 'pills', label: 'Pill strip' },
                                                            { value: 'none', label: 'Hidden' },
                                                        ]}
                                                        value={tabMenu?.children_nav ?? 'sidebar'}
                                                        disabled={!canUpdateNavigation}
                                                        onChange={(value) => {
                                                            if (value) {
                                                                menuDefinitionMutation.mutate({
                                                                    menuKey: 'web_header',
                                                                    payload: { children_nav: value as TNavigationChildrenNavMode },
                                                                });
                                                            }
                                                        }}
                                                    />
                                                    <div>
                                                        <Text size="sm" fw={500} lh="var(--mantine-line-height-sm)" mb={7}>
                                                            Child page extras
                                                        </Text>
                                                        <Stack gap={8}>
                                                            <Switch
                                                                size="sm"
                                                                label="Breadcrumbs"
                                                                checked={tabMenu?.show_breadcrumbs ?? false}
                                                                disabled={!canUpdateNavigation}
                                                                onChange={(event) => {
                                                                    menuDefinitionMutation.mutate({
                                                                        menuKey: 'web_header',
                                                                        payload: { show_breadcrumbs: event.currentTarget.checked },
                                                                    });
                                                                }}
                                                            />
                                                            <Switch
                                                                size="sm"
                                                                label="Prev / next pager"
                                                                checked={tabMenu?.show_pager ?? true}
                                                                disabled={!canUpdateNavigation}
                                                                onChange={(event) => {
                                                                    menuDefinitionMutation.mutate({
                                                                        menuKey: 'web_header',
                                                                        payload: { show_pager: event.currentTarget.checked },
                                                                    });
                                                                }}
                                                            />
                                                        </Stack>
                                                    </div>
                                                </>
                                            ) : null}
                                            {tab.key === 'web_footer' ? (
                                                <Select
                                                    w={260}
                                                    label="Footer layout"
                                                    data={WEB_FOOTER_PRESET_OPTIONS.map((opt) => ({
                                                        value: opt.value,
                                                        label: opt.label,
                                                    }))}
                                                    renderOption={renderPresetOption(WEB_FOOTER_PRESET_OPTIONS)}
                                                    value={footerPreset}
                                                    disabled={!canUpdateNavigation}
                                                    onChange={(value) => {
                                                        if (value) menuDefinitionMutation.mutate({ menuKey: 'web_footer', payload: { preset: value } });
                                                    }}
                                                />
                                            ) : null}
                                            <MaxRootItemsInput
                                                menuKey={tab.key}
                                                itemLimit={itemLimit}
                                                disabled={!canUpdateNavigation}
                                                onCommit={(next) => {
                                                    menuDefinitionMutation.mutate({
                                                        menuKey: tab.key,
                                                        payload: { item_limit: next },
                                                    });
                                                }}
                                            />
                                        </Group>
                                    </Group>
                                    {tab.key === 'web_header' && !headerLayerMode && topLayerCount > 0 ? (
                                        <Alert color="blue" variant="light" mt="sm" p="xs">
                                            {topLayerCount} item{topLayerCount === 1 ? '' : 's'} assigned to the top row
                                            {' '}are appended after the main items in single-row presets. Their assignment
                                            {' '}is kept — switch back to a double preset to restore the split.
                                        </Alert>
                                    ) : null}
                                    {tab.key === 'web_footer' && footerPreset === 'inline' ? (
                                        <Alert color="blue" variant="light" mt="sm" p="xs">
                                            Inline layout hides group headings and shows their links in one flat row.
                                            {' '}Groups are kept and restored when you switch back to columns.
                                        </Alert>
                                    ) : null}
                                    <NavigationStructuralPreview
                                        menuKey={tab.key}
                                        items={tabItems}
                                        layerMode={headerLayerMode}
                                        footerPreset={footerPreset}
                                        itemLimit={itemLimit}
                                        pageById={pageById}
                                        resolvedLabelByItemId={isActiveMenuTab ? resolvedLabelByItemId : new Map()}
                                    />
                                </Paper>

                                <div>
                                    <Text fw={600} mb="xs">Menu structure</Text>
                                    <NavigationMenuItemsList
                                        menuKey={tab.key}
                                        items={tabItems}
                                        nestedItems={tabNestedItems}
                                        layerMode={headerLayerMode}
                                        preset={headerPreset ?? footerPreset}
                                        languageId={currentLanguageId}
                                        pageById={pageById}
                                        resolvedLabelByItemId={isActiveMenuTab ? resolvedLabelByItemId : new Map()}
                                        highlightedItemId={isActiveMenuTab ? highlightedItemId : null}
                                        canUpdate={canUpdateNavigation && isActiveMenuTab}
                                        onReorder={(order) => reorderMutation.mutate(order)}
                                        onEdit={setManualEditItem}
                                        onAddExistingChildPage={isActiveMenuTab ? openAddExistingChild : () => {}}
                                        onCreateChildPage={canCreatePages ? openCreatePageHere : undefined}
                                        onRemove={(itemId) => deleteMutation.mutate(itemId)}
                                        isRemovePending={deleteMutation.isPending}
                                    />
                                </div>
                            </Stack>
                        </Tabs.Panel>
                    );
                })}

                <Tabs.Panel value="settings" pt="md">
                    <NavigationSettingsPanel
                        settings={data.settings}
                        isSaving={settingsMutation.isPending}
                        readOnly={!canUpdateNavigation}
                        onSave={(payload) => settingsMutation.mutate(payload)}
                    />
                </Tabs.Panel>

                {showExportImportTab ? (
                    <Tabs.Panel value="export_import" pt="md">
                        <NavigationExportImportPanel
                            onImported={() => refreshBuilderFully({ pages: true, publicNav: true })}
                        />
                    </Tabs.Panel>
                ) : null}
            </Tabs>

            <RevisionHistoryModal
                opened={menuHistoryOf !== null}
                onClose={() => setMenuHistoryOf(null)}
                kind="navigation_menu"
                itemId={menuHistoryOf?.key ?? null}
                title={menuHistoryOf ? `History · menu ${menuHistoryOf.label}` : 'History'}
            />

            <AddMenuItemModal
                menuKey={activeMenu}
                parentItemId={addParentItemId}
                parentItemLabel={addParentItemLabel}
                menuItems={items}
                opened={addOpen}
                onClose={() => {
                    setAddOpen(false);
                    setAddParentItemId(null);
                    setAddParentItemLabel(null);
                }}
                onCreated={() => refreshBuilderFully({ pages: true, publicNav: true })}
            />

            <EditMenuItemModal
                menuKey={activeMenu}
                item={editItem}
                menuItems={items}
                previewItems={previewItems}
                opened={editItem !== null}
                onClose={() => {
                    setManualEditItem(null);
                    if (highlightedItemId) {
                        replaceTabInUrl(activeTab);
                    }
                }}
                onSaved={() => refreshBuilderFully({ pages: true, publicNav: true })}
            />

            <CreatePageModal
                opened={createPageOpen}
                onClose={() => { setCreatePageOpen(false); setCreatePrefill(null); }}
                parentPage={createPrefill?.parentPage ?? null}
                navigationPrefill={createPrefill ? {
                    menuKey: createPrefill.menuKey,
                    parentItemId: createPrefill.parentItemId,
                } : undefined}
            />
        </Stack>
    );
}
