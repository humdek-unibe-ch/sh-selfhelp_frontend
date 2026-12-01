/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import {
  Box,
  Title,
  Text,
  Stack,
  Alert,
  Loader,
} from '@mantine/core';
import { 
  IconInfoCircle,
  IconAlertCircle
} from '@tabler/icons-react';
import { AdminShell } from '../../../components/cms/admin-shell/AdminShell';
import { PageSections } from '../../../components/cms/pages/page-sections/PageSections';
import { ConfigurationPageEditor } from '../../../components/cms/pages/configuration-page-editor/ConfigurationPageEditor';
import { useAdminPages, type IPageHierarchy } from '../../../../hooks/useAdminPages';
import { isMarkedDeleted } from '../../../../utils/deleted.utils';
import { DeletedPagePanel } from '../../../components/cms/pages/deleted-page-panel/DeletedPagePanel';
import { useSelectedAdminPage } from '../../../../hooks/useSelectedAdminPage';
import { useSyncDocumentMetadata } from '../../../../hooks/useSyncDocumentMetadata';

import { PageInspector } from '../../../components/cms/pages/page-inspector/PageInspector';
import { SectionInspector } from '../../../components/cms/sections';
import { PageEditorSplitter } from './PageEditorSplitter';
import { PageRightsProvider } from '../../../components/cms/pages/page-rights/PageRightsContext';

const ADMIN_TAB_SUFFIX = 'Pages · Admin · SelfHelp';

/**
 * Utility function to flatten a hierarchical pages array into a flat array
 */
function _flattenPages(pages: IPageHierarchy[]): IPageHierarchy[] {
  const flattened: IPageHierarchy[] = [];

  function flatten(pageList: IPageHierarchy[]) {
    pageList.forEach(page => {
      flattened.push(page);
      if (page.children && page.children.length > 0) {
        flatten(page.children);
      }
    });
  }

  flatten(pages);
  return flattened;
}

function AdminPagesContent() {
  const params = useParams();
  const { configurationPages, isFetching, error } = useAdminPages();

  // Parse slug to get keyword and sectionId
  const { keyword, sectionId } = useMemo(() => {
    const slug = params.slug;

    if (!slug || !Array.isArray(slug)) {
      return { keyword: null, sectionId: null };
    }

    const rawKeyword = slug[0] || null;
    const rawSectionId = slug[1] ? parseInt(slug[1], 10) : null;

    return {
      keyword: rawKeyword,
      sectionId: rawSectionId !== null && !isNaN(rawSectionId) ? rawSectionId : null,
    };
  }, [params.slug]);

  // Subscribe only to the currently selected page. Unlike `useAdminPages`,
  // this hook uses `select` to narrow the cache to one `IAdminPage`, so
  // unrelated page mutations don't re-render this tree while the user is
  // typing in the inspector.
  const {
    page: selectedPage,
    isLoading: isPageLoading,
  } = useSelectedAdminPage(keyword);

  const hasAnyPages = Boolean(selectedPage) || (configurationPages?.length ?? 0) > 0;

  // Reflect the selected page in the browser tab. When no page is selected
  // we leave the title alone so the server-rendered fallback from
  // `/admin/pages/layout.tsx` ("Pages · Admin · SelfHelp") keeps showing.
  const tabTitle = keyword ? `${keyword} · ${ADMIN_TAB_SUFFIX}` : null;
  useSyncDocumentMetadata(tabTitle, null);

  const isConfigurationPage = useMemo(() => {
    if (!selectedPage || !configurationPages) return false;
    return configurationPages.some(cp => cp.id_pages === selectedPage.id_pages);
  }, [selectedPage, configurationPages]);

  // Memoize aside content to prevent unnecessary re-renders
  // CRITICAL FIX: Extract IDs outside useMemo and ONLY depend on primitive values
  // selectedPage object gets recreated due to useAdminPages select function creating new references
  // This was causing unmount/remount cycles when typing in fields
  const pageDeleted = selectedPage ? isMarkedDeleted(selectedPage) : false;
  const pageId = selectedPage && !pageDeleted ? selectedPage.id_pages : undefined;
  
  const asideContent = useMemo(() => {
    if (isConfigurationPage || pageDeleted) {
      return null;
    }

    const shouldShowSectionInspector = sectionId && !isNaN(sectionId);
    if (shouldShowSectionInspector && pageId) {
      return (
        <SectionInspector 
          key={`section-${pageId}-${sectionId}`}
          pageId={pageId} 
          sectionId={sectionId}
        />
      );
    }
    
    // For PageInspector, we need the full object, but check it exists without depending on it
    if (pageId && !shouldShowSectionInspector) {
      return (
        <PageInspector 
          key={`page-${pageId}`}
          page={selectedPage!} 
          isConfigurationPage={isConfigurationPage}
        />
      );
    }
    
    return null;
    // CRITICAL: Only depend on primitive values (numbers/booleans), NOT objects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfigurationPage, pageDeleted, sectionId, pageId]);

  // Render main content
  const renderMainContent = () => {
    // Show loading when no keyword is selected
    if (!keyword) {
      return (
        <Stack align="center" py="xl">
          <IconInfoCircle size="3rem" color="var(--mantine-color-gray-5)" />
          <Title order={1} size="h3" c="dimmed">Select a Page</Title>
          <Text c="dimmed" ta="center">
            Choose a page from the navigation to start editing its content and sections.
          </Text>
        </Stack>
      );
    }

    // Show loading spinner on initial load when no data exists
    if (isPageLoading && !hasAnyPages) {
      return (
        <Stack align="center" py="xl">
          <Loader size="lg" />
          <Text size="lg" c="dimmed">Loading page data...</Text>
        </Stack>
      );
    }

    if (error) {
      return (
        <Alert 
          icon={<IconAlertCircle size="1rem" />} 
          title="Error loading page data" 
          color="red"
          variant="light"
        >
          Failed to load page information. Please try again.
        </Alert>
      );
    }

    if (!selectedPage) {
      return (
        <Alert 
          icon={<IconAlertCircle size="1rem" />} 
          title="Page not found" 
          color="orange"
          variant="light"
        >
          No page found with keyword: {keyword}
        </Alert>
      );
    }

    if (isMarkedDeleted(selectedPage)) {
      return <DeletedPagePanel page={selectedPage} />;
    }

    // Show configuration page editor if it's a config page
    if (isConfigurationPage) {
      return <ConfigurationPageEditor page={selectedPage} />;
    }

    return (
      <Box className={`h-full overflow-hidden transition-opacity duration-200 ${isFetching ? 'opacity-90' : 'opacity-100'}`}>
        <PageSections 
          pageId={selectedPage.id_pages} 
          pageName={selectedPage.keyword}
          pageUrl={selectedPage.url}
          initialSelectedSectionId={sectionId}
        />
      </Box>
    );
  };

  // Tree + inspector are resizable siblings; sizes live in PageEditorSplitter.
  // Both read what the caller may do with this page from PageRightsProvider.
  return (
    <AdminShell fullHeightMain>
      <PageRightsProvider pageId={pageId}>
      {asideContent ? (
        <PageEditorSplitter
          tree={renderMainContent()}
          inspector={asideContent}
        />
      ) : (
        <Box h="100%" data-admin-page-editor>
          {renderMainContent()}
        </Box>
      )}
      </PageRightsProvider>
    </AdminShell>
  );
}

export default function AdminPagesPage() {
  return <AdminPagesContent />;
}
