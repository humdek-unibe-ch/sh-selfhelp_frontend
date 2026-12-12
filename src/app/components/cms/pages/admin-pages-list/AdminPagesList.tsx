/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
    TextInput, 
    ScrollArea, 
    Text, 
    UnstyledButton, 
    Group, 
    Box,
    Collapse,
    ThemeIcon,
    Loader,
    Alert,
    Stack,
    Button
} from '@mantine/core';
import { 
    IconSearch, 
    IconFile, 
    IconChevronRight, 
    IconAlertCircle,
    IconFileText,
    IconWorld,
    IconTransfer,
    IconApps
} from '@tabler/icons-react';
import { PageExportImportModal } from './PageExportImportModal';
import Link from 'next/link';
import { useAdminPages } from '../../../../../hooks/useAdminPages';
import { useCmsAppsQuery } from '../../../../../hooks/useCmsApps';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { type IAdminPage } from '../../../../../types/responses/admin/admin.types';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import {
    DeletedBadge,
    DELETED_ROW_STYLE,
    RestoreActionIcon,
    ShowDeletedSwitch,
} from '../../shared/deleted-items';
import { isMarkedDeleted } from '../../../../../utils/deleted.utils';
import { useRestorePage } from '../../../../../hooks/usePageRestore';
import {
    groupRootPagesByCmsApp,
    isCmsSurfaceAdminPage,
    shouldShowCmsAppPageGroups,
} from '../../cms-apps/cmsAppPages.utils';
import {
    useSelectedKeyword,
    useSetSelectedKeyword,
    useExpandedPageIds,
    useTogglePageExpanded,
    useExpandPagePath,
    useSetShowDeletedPages,
    useShowDeletedPages,
} from '../../../../store/admin.store';
import classes from './AdminPagesList.module.css';

interface AdminPagesListProps {
    onPageSelect?: (page: IAdminPage) => void;
}

interface PageTreeItem extends IAdminPage {
    children: PageTreeItem[];
    level: number;
}

export function AdminPagesList({ onPageSelect }: AdminPagesListProps) {
    const router = useRouter();
    const { permissionChecker } = useAuthUser();
    const showDeleted = useShowDeletedPages();
    const setShowDeleted = useSetShowDeletedPages();
    const { pages, isLoading, error } = useAdminPages();
    const restorePage = useRestorePage();
    const mayShowDeletedSwitch = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_DELETE) ?? false;
    const { data: cmsApps = [] } = useCmsAppsQuery({}, permissionChecker?.canReadCmsApps() ?? false);
    const [searchQuery, setSearchQuery] = useState('');
    const [exportImportOpen, setExportImportOpen] = useState(false);
    const [exportImportTab, setExportImportTab] = useState<'export' | 'examples'>('export');
    
    // Only the selected *keyword* lives in the store; the matching page
    // object is derived from the React Query cache when needed so we don't
    // re-render the whole tree on unrelated page mutations.
    const selectedKeyword = useSelectedKeyword();
    const setSelectedKeyword = useSetSelectedKeyword();
    const expandedPageIds = useExpandedPageIds();
    const togglePageExpanded = useTogglePageExpanded();
    const expandPagePath = useExpandPagePath();

    const selectedPage = useMemo(() => {
        if (!selectedKeyword || !pages) return null;
        return pages.find((p) => p.keyword === selectedKeyword) ?? null;
    }, [selectedKeyword, pages]);

    // Transform flat pages array into nested tree structure.
    // Admin CMS-surface pages live under CMS Apps; public CMS-app pages stay here.
    const pageTree = useMemo(() => {
        if (!pages || pages.length === 0) return [];

        const contentOnly = pages.filter((page) => !isCmsSurfaceAdminPage(page));

        // Create a map for quick lookup
        const pageMap = new Map<number, PageTreeItem>();
        const rootPages: PageTreeItem[] = [];

        // First pass: create all page items
        contentOnly.forEach(page => {
            pageMap.set(page.id_pages, {
                ...page,
                children: [],
                level: 0
            });
        });

        // Second pass: build the tree structure
        contentOnly.forEach(page => {
            const pageItem = pageMap.get(page.id_pages)!;
            
            if (page.id_parent_page === null || !pageMap.has(page.id_parent_page)) {
                // Root level page (or parent was a CMS-app page)
                rootPages.push(pageItem);
            } else {
                // Child page
                const parentPage = pageMap.get(page.id_parent_page);
                if (parentPage) {
                    pageItem.level = parentPage.level + 1;
                    parentPage.children.push(pageItem);
                }
            }
        });

        return rootPages;
    }, [pages]);

    // Auto-expand path to selected page when page changes
    useEffect(() => {
        if (selectedPage && pages.length > 0) {
            expandPagePath(selectedPage, pages);
        }
    }, [selectedPage, pages, expandPagePath]);

    // Filter pages based on search query
    const filteredPages = useMemo(() => {
        if (!searchQuery.trim()) return pageTree;

        const filterPages = (pages: PageTreeItem[]): PageTreeItem[] => {
            return pages.reduce((acc: PageTreeItem[], page) => {
                const matchesSearch = 
                    page.keyword.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    page.url.toLowerCase().includes(searchQuery.toLowerCase());

                const filteredChildren = filterPages(page.children);
                
                if (matchesSearch || filteredChildren.length > 0) {
                    acc.push({
                        ...page,
                        children: filteredChildren
                    });
                }

                return acc;
            }, []);
        };

        return filterPages(pageTree);
    }, [pageTree, searchQuery]);

    const cmsAppNameById = useMemo(
        () => new Map(cmsApps.map((app) => [app.id, app.name])),
        [cmsApps],
    );

    // CMS-in-CMS: group Content Pages roots by cms_app_id (public_list/detail stay
    // here for structure editing; cms-surface pages live under CMS Apps).
    const pageGroups = useMemo(
        () => groupRootPagesByCmsApp(filteredPages, cmsAppNameById),
        [filteredPages, cmsAppNameById],
    );
    const showPageGroups = useMemo(() => shouldShowCmsAppPageGroups(pageGroups), [pageGroups]);

    const handlePageClick = (page: IAdminPage) => {
        setSelectedKeyword(page.keyword);
        onPageSelect?.(page);
        const pageUrl = `/admin/pages/${page.keyword}`;
        router.push(pageUrl);
    };

    const handleRestorePage = (page: IAdminPage) => {
        restorePage.mutate({ pageId: page.id_pages, keyword: page.keyword });
    };

    const getPageLevelClass = (level: number): string => {
        switch (level) {
            case 0: return classes.pageLevel0;
            case 1: return classes.pageLevel1;
            case 2: return classes.pageLevel2;
            case 3: return classes.pageLevel3;
            case 4: return classes.pageLevel4;
            case 5: return classes.pageLevel5;
            default: return classes.pageLevel0;
        }
    };

    const renderPageItem = (page: PageTreeItem) => {
        const hasChildren = page.children.length > 0;
        const isOpen = expandedPageIds.has(page.id_pages);
        const isSelected = selectedKeyword === page.keyword;
        const markedDeleted = isMarkedDeleted(page);
        const mayRestore =
            markedDeleted
            && mayShowDeletedSwitch
            && page.can_delete !== false;

        return (
            <Box key={page.id_pages} style={markedDeleted ? DELETED_ROW_STYLE : undefined}>
                <Group
                    gap="xs"
                    wrap="nowrap"
                    className={`${classes.pageItem} ${getPageLevelClass(page.level)} w-full`}
                    data-testid={markedDeleted ? `page-tree-deleted-${page.keyword}` : undefined}
                >
                    <UnstyledButton
                        className="flex-1 min-w-0"
                        data-selected={isSelected || undefined}
                        onClick={() => {
                            handlePageClick(page);
                            if (hasChildren) {
                                togglePageExpanded(page.id_pages);
                            }
                        }}
                    >
                        <Group justify="space-between" gap="xs" wrap="nowrap">
                            <Group gap="xs" wrap="nowrap" className="flex-1 min-w-0">
                                <ThemeIcon
                                    variant="light"
                                    size="sm"
                                    color={hasChildren ? 'blue' : 'gray'}
                                >
                                    {hasChildren ? <IconFile size="0.8rem" /> : <IconFileText size="0.8rem" />}
                                </ThemeIcon>
                                <Box className="flex-1 min-w-0">
                                    <Group gap={6} wrap="nowrap">
                                        <Text size="sm" fw={500} truncate>
                                            {page.keyword}
                                        </Text>
                                        {markedDeleted && <DeletedBadge deletedAt={page.deleted_at} />}
                                    </Group>
                                    <Text size="xs" c="dimmed" truncate>
                                        {page.url}
                                    </Text>
                                </Box>
                            </Group>
                            {hasChildren && (
                                <IconChevronRight
                                    size="1rem"
                                    className={isOpen ? classes.chevronRotated : classes.chevronNormal}
                                />
                            )}
                        </Group>
                    </UnstyledButton>
                    {mayRestore && (
                        <RestoreActionIcon
                            itemLabel="page"
                            loading={restorePage.isPending}
                            onRestore={() => handleRestorePage(page)}
                        />
                    )}
                </Group>

                {hasChildren && (
                    <Collapse expanded={isOpen}>
                        <Box>
                            {page.children.map(child => renderPageItem(child))}
                        </Box>
                    </Collapse>
                )}
            </Box>
        );
    };

    if (isLoading) {
        return (
            <Stack align="center" py="xl">
                <Loader size="sm" />
                <Text size="sm" c="dimmed">Loading pages...</Text>
            </Stack>
        );
    }

    if (error) {
        return (
            <Alert 
                icon={<IconAlertCircle size="1rem" />} 
                title="Error loading pages" 
                color="red"
                variant="light"
            >
                Failed to load admin pages. Please try again.
            </Alert>
        );
    }

    return (
        <Stack gap="sm">
            {mayShowDeletedSwitch && (
                <ShowDeletedSwitch layout="inline"
                    checked={showDeleted}
                    onChange={setShowDeleted}
                    itemsLabel="pages"
                />
            )}
            <TextInput aria-label="Search pages"
                placeholder="Search pages..."
                leftSection={<IconSearch size="1rem" />}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.currentTarget.value)}
                size="sm"
            />
            <Group gap="xs" grow>
                <Button
                    component={Link}
                    href="/admin/cms-apps"
                    variant="light"
                    size="xs"
                    leftSection={<IconApps size="0.9rem" />}
                >
                    CMS Apps
                </Button>
                <Button
                    variant="light"
                    size="xs"
                    leftSection={<IconTransfer size="0.9rem" />}
                    onClick={() => {
                        setExportImportTab('export');
                        setExportImportOpen(true);
                    }}
                >
                    Export / Import
                </Button>
            </Group>

            <PageExportImportModal
                opened={exportImportOpen}
                onClose={() => setExportImportOpen(false)}
                pages={pages ?? []}
                initialTab={exportImportTab}
            />

            <ScrollArea
                className={classes.scrollContainer}
                scrollbarSize={6}
                scrollHideDelay={1000}
            >
                <Stack gap={2} pb="md">
                    {filteredPages.length > 0 ? (
                        showPageGroups ? (
                            pageGroups.map((group, index) => (
                                <Box key={group.appId ?? 'ungrouped'}>
                                    <Group gap={6} px="xs" pt={index === 0 ? 4 : 'sm'} pb={2}>
                                        {group.appId == null ? (
                                            <IconWorld size="0.85rem" color="var(--mantine-color-blue-6)" />
                                        ) : (
                                            <IconApps size="0.85rem" color="var(--mantine-color-grape-6)" />
                                        )}
                                        <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                                            {group.label}
                                        </Text>
                                    </Group>
                                    {group.pages.length > 0 ? (
                                        group.pages.map((page) => renderPageItem(page))
                                    ) : (
                                        <Text size="xs" c="dimmed" px="xs" py={4}>
                                            No pages in this group.
                                        </Text>
                                    )}
                                </Box>
                            ))
                        ) : (
                            filteredPages.map(page => renderPageItem(page))
                        )
                    ) : (
                        <Text size="sm" c="dimmed" ta="center" py="xl">
                            {searchQuery ? 'No pages found matching your search.' : 'No pages available.'}
                        </Text>
                    )}
                </Stack>
            </ScrollArea>
        </Stack>
    );
} 