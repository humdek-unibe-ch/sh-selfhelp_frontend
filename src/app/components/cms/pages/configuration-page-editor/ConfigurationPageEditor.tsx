/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import {
    Paper,
    Title,
    Text,
    Group,
    Badge,
    Stack,
    Box,
    Alert,
    Button,
    ActionIcon,
    Collapse,
    Tabs,
    Container,
    Card,
    SimpleGrid,
    Modal,
    TextInput,
} from '@mantine/core';
import {
    IconInfoCircle,
    IconDeviceFloppy,
    IconChevronDown,
    IconChevronUp,
    IconLanguage,
    IconSettings,
    IconMail,
    IconTrash,
} from '@tabler/icons-react';
import { useForm } from '@mantine/form';
import { useHotkeys } from '@mantine/hooks';
import { useState, useEffect, useMemo } from 'react';
import { type IAdminPage } from '../../../../../types/responses/admin/admin.types';
import { usePageFields } from '../../../../../hooks/usePageDetails';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { useUpdatePageMutation } from '../../../../../hooks/mutations/useUpdatePageMutation';
import { LANGUAGE_INDEPENDENT_ID } from '@selfhelp/shared';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { type IUpdatePageData, type IUpdatePageRequest } from '../../../../../types/requests/admin/update-page.types';
import styles from './ConfigurationPageEditor.module.css';
import { FieldRenderer, type IFieldData } from '../../shared/field-renderer/FieldRenderer';
import { useQueryClient } from '@tanstack/react-query';
import { 
    processAllFields,
    validateFieldProcessing,
    initializeFieldFormValues
} from '../../../../../utils/field-processing.utils';
import { type IPageField } from '../../../../../types/common/pages.type';
import { useInterpolationVariables } from '../../../../../hooks/useInterpolationVariables';
import { PageReadOnlyBanner, ReadOnlyFieldset, usePageEditRights } from '../page-rights/PageRightsContext';
import { useDeletePageMutation } from '../../../../../hooks/mutations/useDeletePageMutation';
import { useRouter } from 'next/navigation';
import { CAN_BE_RESTORED_TEXT } from '../../shared/deleted-items';

interface ConfigurationPageEditorProps {
    page: IAdminPage;
}

interface IConfigFormValues {
    fields: Record<string, Record<number, string>>; // fields[fieldName][languageId] = content
}

/**
 * Mail-config content fields are grouped per e-mail so each "Subject + Body"
 * pair sits together in a titled card instead of a cramped auto-fill grid where
 * the subjects overflow (issue #56). Fields are matched by name prefix; anything
 * unmatched falls back to the normal grid.
 */
const MAIL_CONFIG_KEYWORD = 'sh-mail-config';
const MAIL_FIELD_GROUPS: Array<{ title: string; prefix: string }> = [
    { title: 'Welcome e-mail', prefix: 'mail_welcome_' },
    { title: 'Account confirmation', prefix: 'mail_confirm_' },
    { title: 'Password recovery', prefix: 'mail_recovery_' },
    { title: 'Password changed', prefix: 'mail_password_changed_' },
    { title: 'Two-factor authentication', prefix: 'mail_2fa_' },
];

// Subject before Body within a group.
function mailFieldOrder(name: string): number {
    if (name.endsWith('_subject')) return 0;
    if (name.endsWith('_body')) return 1;
    return 2;
}

export function ConfigurationPageEditor({ page }: ConfigurationPageEditorProps) {
    const [contentExpanded, setContentExpanded] = useState(true);
    const [propertiesExpanded, setPropertiesExpanded] = useState(true);
    const [activeLanguageTab, setActiveLanguageTab] = useState<string>('');
    const [deleteModalOpened, setDeleteModalOpened] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');
    const queryClient = useQueryClient();
    const router = useRouter();
    const { canDelete, allowDelete } = usePageEditRights();

    const deletePageMutation = useDeletePageMutation({
        onSuccess: () => {
            setDeleteModalOpened(false);
            setDeleteConfirmText('');
            router.push('/admin/pages');
        },
    });

    // Fetch page fields
    const {
        data: pageFieldsData,
        isLoading: fieldsLoading,
        error: fieldsError,
        refetch: refetchPageFields
    } = usePageFields(page.id_pages, true);

    // Fetch available languages
    const { languages: languagesData, isLoading: languagesLoading } = usePublicLanguages();

    // Interpolation `{{ }}` picker for this config page's CONTENT fields (issue
    // #56 v2). The backend returns the mail catalog (system.* + system.special.*
    // links) for the mail-config page — whose content fields are email templates
    // rendered by the mail subsystem — and an empty catalog for every other
    // config page, so the picker only appears where tokens actually resolve.
    const { data: pageDataVariables } = useInterpolationVariables('page', page.id_pages, true);

    // Set default active language tab once languages load. Render-phase update:
    // the `!activeLanguageTab` guard makes it run once, replacing the effect.
    if (languagesData.length > 0 && !activeLanguageTab) {
        setActiveLanguageTab(languagesData[0].id.toString());
    }

    // Update page mutation
    const updatePageMutation = useUpdatePageMutation({
        // The mutation shows the success toast; one is enough.
        onSuccess: () => {
            // Refetch page fields to reload the data
            void refetchPageFields();
            
            //TODO: Create a hook shareable #1
            // Invalidate relevant queries to refresh data - keys from the central registry
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.ADMIN_PAGES }); // Admin pages list
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_FIELDS(page.keyword) }); // Page fields
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_SECTIONS(page.keyword) }); // Page sections
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_KEYWORD_ALL }); // Frontend page content
            void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.FRONTEND_PAGES_ALL }); // Frontend pages with language
        }
    });

    // Form for configuration editing
    const form = useForm<IConfigFormValues>({
        initialValues: {
            fields: {}
        }
    });

    // Get description field value
    const descriptionValue = useMemo(() => {
        if (!pageFieldsData?.fields || !languagesData.length) return '';

        const descriptionField = pageFieldsData.fields.find(f => f.name.toLowerCase() === 'description');
        if (!descriptionField) return '';

        // Get the first language's description
        const firstLang = languagesData[0];
        const translation = descriptionField.translations.find(t => t.language_id === firstLang.id);
        return translation?.content || '';
    }, [pageFieldsData, languagesData]);

    // Filter out system fields (title and description) from content fields
    const contentFields = useMemo(() => {
        if (!pageFieldsData?.fields) return [];
        return pageFieldsData.fields.filter(field =>
            field.display &&
            !['title', 'description'].includes(field.name.toLowerCase())
        );
    }, [pageFieldsData]);

    const propertyFields = useMemo(() => {
        if (!pageFieldsData?.fields) return [];
        return pageFieldsData.fields.filter(field => !field.display);
    }, [pageFieldsData]);

    // Check if we have multiple languages for content fields
    const hasMultipleLanguages = useMemo(() => {
        return languagesData.length > 1;
    }, [languagesData]);

    // Update form when page data changes
    useEffect(() => {
        if (pageFieldsData && languagesData.length > 0) {
            // Use the modular field initialization utility that handles content vs property fields correctly
            const fieldsObject = initializeFieldFormValues(pageFieldsData.fields, languagesData);

            form.setValues({ fields: fieldsObject });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional init from loaded page data; `form` is a fresh object each render, so depending on it would re-run every render and clobber edits. `form.setValues` is stable.
    }, [pageFieldsData, languagesData]);

    // Debug: Monitor form value changes for CSS fields
    useEffect(() => {
        if (pageFieldsData?.fields && form.values.fields) {
            const _cssFields = pageFieldsData.fields.filter(f => f.type === 'css');
        }
    }, [form.values.fields, pageFieldsData?.fields, languagesData]);

    // Changing a configuration page needs the update right on it (server flags).
    const { canUpdate } = usePageEditRights();

    // Save hotkey (Ctrl+S)
    useHotkeys([
        ['ctrl+S', (e) => {
            e.preventDefault();
            if (canUpdate) handleSave();
        }]
    ]);

    const handleSave = () => {

        // Validate field processing rules
        const validationWarnings: string[] = [];
        pageFieldsData?.fields.forEach(field => {
            const validation = validateFieldProcessing(field);
            validationWarnings.push(...validation.warnings);
        });
        

        // Prepare data - configuration pages don't need page properties
        const pageData: IUpdatePageData = {
            url: page.url,
            headless: pageFieldsData?.page.headless || false,
            openAccess: pageFieldsData?.page.openAccess || false,
            pageAccessTypeCode: pageFieldsData?.page.pageAccessType?.lookupCode || '',
        };

        // Use the modular field processing utility
        const processedFields = processAllFields({
            fields: pageFieldsData?.fields || [],
            formValues: form.values.fields || {},
            languages: languagesData
        });

        const backendPayload: IUpdatePageRequest = {
            pageData,
            fields: processedFields.fieldEntries
        };

        // Debug: Log the final payload with field analysis
        const _cssFields = processedFields.fieldEntries.filter(f => {
            const field = pageFieldsData?.fields.find(pf => pf.id === f.fieldId);
            return field?.type === 'css';
        });

        updatePageMutation.mutate({
            pageId: page.id_pages,
            updateData: backendPayload
        });
    };

    // Render content field
    const renderContentField = (field: IPageField, languageId: number) => {
        const currentLanguage = languagesData.find(lang => lang.id === languageId);
        const locale = hasMultipleLanguages && currentLanguage ? currentLanguage.locale : undefined;
        const fieldValue = form.values.fields?.[field.name]?.[languageId] ?? '';
        
        // Convert IPageField to IFieldData
        const fieldData: IFieldData = {
            id: field.id,
            name: field.name,
            title: field.title,
            type: field.type,
            default_value: field.default_value,
            help: field.help,
            display: field.display,
            config: field.config,
            translations: field.translations || []
        };
        
        return (
            <FieldRenderer
                key={`${field.id}-${languageId}`}
                field={fieldData}
                value={fieldValue}
                onChange={(value) => {
                    const fieldKey = `fields.${field.name}.${languageId}`;
                    form.setFieldValue(fieldKey, value);
                }}
                locale={locale}
                dataVariables={pageDataVariables}
                // Mail-config bodies are email templates: enable the email "Style"
                // preset dropdown so admins can apply email-safe presets
                // (buttons, callouts, muted text, inline code) (issue #56).
                emailStyles={page.keyword === 'sh-mail-config'}
            />
        );
    };

    // Render the content fields for one language: grouped Subject/Body cards for
    // the mail-config page, otherwise the standard responsive grid.
    const renderContentLayout = (languageId: number) => {
        const isMailConfig = page.keyword === MAIL_CONFIG_KEYWORD;

        if (isMailConfig) {
            const remaining = [...contentFields];
            const groups = MAIL_FIELD_GROUPS.map(group => {
                const groupFields = remaining
                    .filter(f => f.name.startsWith(group.prefix))
                    .sort((a, b) => mailFieldOrder(a.name) - mailFieldOrder(b.name));
                groupFields.forEach(f => remaining.splice(remaining.indexOf(f), 1));
                return { ...group, fields: groupFields };
            }).filter(group => group.fields.length > 0);

            return (
                <Stack gap="md">
                    <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md" verticalSpacing="md">
                        {groups.map(group => (
                            <Paper key={group.prefix} withBorder radius="md" p="md">
                                <Group gap="xs" mb="sm">
                                    <IconMail size={18} color="var(--mantine-color-blue-6)" />
                                    <Text fw={600} size="sm">{group.title}</Text>
                                </Group>
                                <Stack gap="md">
                                    {group.fields.map(field => (
                                        <div key={field.id}>{renderContentField(field, languageId)}</div>
                                    ))}
                                </Stack>
                            </Paper>
                        ))}
                    </SimpleGrid>
                    {remaining.length > 0 && (
                        <div className={styles.fieldGrid}>
                            {remaining.map(field => (
                                <div key={field.id}>{renderContentField(field, languageId)}</div>
                            ))}
                        </div>
                    )}
                </Stack>
            );
        }

        return (
            <div className={styles.fieldGrid}>
                {contentFields.map(field => (
                    <div key={field.id}>{renderContentField(field, languageId)}</div>
                ))}
            </div>
        );
    };

    // Render property field
    const renderPropertyField = (field: IPageField) => {
        // Property fields use the language-independent sentinel
        const langId = LANGUAGE_INDEPENDENT_ID;
        const fieldValue = form.values.fields?.[field.name]?.[langId] ?? '';
        
        // Convert IPageField to IFieldData
        const fieldData: IFieldData = {
            id: field.id,
            name: field.name,
            title: field.title,
            type: field.type,
            default_value: field.default_value,
            help: field.help,
            display: field.display,
            config: field.config,
            translations: field.translations || []
        };
        
        return (
          <FieldRenderer
            field={fieldData}
            value={fieldValue}
            onChange={(value) => {
              form.setFieldValue(`fields.${field.name}.1`, String(value));
            }}
          />
        );
    };

    if (fieldsLoading || languagesLoading) {
        return (
            <Container size="xl" p="md">
                <Alert color="blue">Loading configuration page...</Alert>
            </Container>
        );
    }

    if (fieldsError) {
        return (
            <Container size="xl" p="md">
                <Alert color="red" title="Error loading page details">
                    {fieldsError.message}
                </Alert>
            </Container>
        );
    }

    return (
        <Box className={styles.backgroundGray} style={{ minHeight: '100vh' }}>
            <Container size="xl" p="md" className={styles.fullHeight}>
                <Stack gap="lg" className={styles.fullHeight}>
                    {/* Info Alert - moved to top */}
                    <Alert
                        icon={<IconInfoCircle size="1.2rem" />}
                        color="blue"
                        variant="light"
                        radius="md"
                    >
                        <Text size="sm">
                            Configuration pages control system-wide settings and behaviors.
                            The <strong>title</strong> and <strong>description</strong> fields are system-managed and cannot be edited directly.
                        </Text>
                    </Alert>

                    <PageReadOnlyBanner />

                    {/* Header Section - made smaller */}
                    <Paper shadow="md" p="md" withBorder radius="md" className={styles.headerSection}>
                        <Group justify="space-between" align="center">
                            <Group gap="xs">
                                <Badge color="purple" variant="filled" size="md" radius="md">
                                    Configuration Page
                                </Badge>
                                <Title order={2} fw={600}>
                                    {page.keyword}
                                </Title>
                            </Group>
                            {canUpdate && (
                                <Button
                                    leftSection={<IconDeviceFloppy size="1rem" />}
                                    onClick={handleSave}
                                    size="sm"
                                    loading={updatePageMutation.isPending}
                                    radius="sm"
                                >
                                    Save
                                </Button>
                            )}
                        </Group>
                        <Group>
                            {descriptionValue && (
                                <Text c="dimmed" size="sm" ml="xs" mt="xs">
                                    {descriptionValue}
                                </Text>
                            )}
                        </Group>
                    </Paper>

                    {/* Content Section */}
                    {contentFields.length > 0 && (
                        <Card shadow="sm" withBorder radius="md">
                            <Card.Section
                                p="md"
                                className={styles.contentSectionHeader}
                                onClick={() => setContentExpanded(!contentExpanded)}
                            >
                                <Group justify="space-between">
                                    <Group gap="sm">
                                        <IconLanguage size={20} color="var(--mantine-color-blue-6)" />
                                        <Title order={4}>Content</Title>
                                        <Badge color="blue" variant="light" size="sm">{contentFields.length} fields</Badge>
                                    </Group>
                                    <ActionIcon aria-label={contentExpanded ? 'Collapse Content' : 'Expand Content'} aria-expanded={contentExpanded} variant="subtle" size="md">
                                        {contentExpanded ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
                                    </ActionIcon>
                                </Group>
                            </Card.Section>

                            <Collapse expanded={contentExpanded}>
                                <Card.Section p="lg">
                                    {hasMultipleLanguages ? (
                                        <Tabs value={activeLanguageTab} onChange={(value) => setActiveLanguageTab(value || languagesData[0]?.id.toString() || '')}>
                                            <Tabs.List mb="md">
                                                {languagesData.map(lang => {
                                                    const langId = lang.id.toString();
                                                    return (
                                                        <Tabs.Tab key={langId} value={langId} fw={500}>
                                                            {lang.language}
                                                        </Tabs.Tab>
                                                    );
                                                })}
                                            </Tabs.List>

                                            {languagesData.map(lang => {
                                                const langId = lang.id.toString();
                                                return (
                                                    <Tabs.Panel key={langId} value={langId}>
                                                        <ReadOnlyFieldset readOnly={!canUpdate}>{renderContentLayout(lang.id)}</ReadOnlyFieldset>
                                                    </Tabs.Panel>
                                                );
                                            })}
                                        </Tabs>
                                    ) : (
                                        <ReadOnlyFieldset readOnly={!canUpdate}>{renderContentLayout(languagesData[0]?.id || 1)}</ReadOnlyFieldset>
                                    )}
                                </Card.Section>
                            </Collapse>
                        </Card>
                    )}

                    {/* Properties Section */}
                    {propertyFields.length > 0 && (
                        <Card shadow="sm" withBorder radius="md">
                            <Card.Section
                                p="md"
                                className={styles.propertiesSectionHeader}
                                onClick={() => setPropertiesExpanded(!propertiesExpanded)}
                            >
                                <Group justify="space-between">
                                    <Group gap="sm">
                                        <IconSettings size={20} color="var(--mantine-color-purple-6)" />
                                        <Title order={4}>Properties</Title>
                                        <Badge color="purple" variant="light" size="sm">{propertyFields.length} properties</Badge>
                                    </Group>
                                    <ActionIcon aria-label={propertiesExpanded ? 'Collapse Properties' : 'Expand Properties'} aria-expanded={propertiesExpanded} variant="subtle" size="md">
                                        {propertiesExpanded ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
                                    </ActionIcon>
                                </Group>
                            </Card.Section>

                            <Collapse expanded={propertiesExpanded}>
                                <Card.Section p="lg">
                                    <ReadOnlyFieldset readOnly={!canUpdate}>
                                    <div className={styles.fieldGrid}>
                                        {propertyFields.map(field => (
                                            <div key={field.id}>
                                                {renderPropertyField(field)}
                                            </div>
                                        ))}
                                    </div>
                                    </ReadOnlyFieldset>
                                </Card.Section>
                            </Collapse>
                        </Card>
                    )}

                    {allowDelete && (
                        <Card shadow="sm" withBorder radius="md" p="md">
                            <Stack gap="sm">
                                <Title order={4}>Actions</Title>
                                <Button
                                    leftSection={<IconTrash size="1rem" />}
                                    color="red"
                                    variant="outline"
                                    onClick={() => setDeleteModalOpened(true)}
                                    disabled={!canDelete}
                                    data-testid="page-delete-button"
                                >
                                    Delete Page
                                </Button>
                            </Stack>
                        </Card>
                    )}
                </Stack>
            </Container>

            <Modal
                opened={deleteModalOpened}
                onClose={() => {
                    setDeleteModalOpened(false);
                    setDeleteConfirmText('');
                }}
                title="Delete Page"
                centered
            >
                <Stack gap="md">
                    <Alert color="orange" title="Mark deleted">
                        {CAN_BE_RESTORED_TEXT} The page keeps its draft, versions and history on the server.
                    </Alert>
                    <Text size="sm">
                        Type the page keyword <Text span fw={700}>{page.keyword}</Text> to confirm.
                    </Text>
                    <TextInput
                        aria-label="Page keyword to confirm"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.currentTarget.value)}
                    />
                    <Group justify="flex-end">
                        <Button variant="outline" onClick={() => setDeleteModalOpened(false)}>
                            Cancel
                        </Button>
                        <Button
                            color="red"
                            disabled={deleteConfirmText !== page.keyword}
                            loading={deletePageMutation.isPending}
                            onClick={() => deletePageMutation.mutate(page.id_pages)}
                        >
                            Delete Page
                        </Button>
                    </Group>
                </Stack>
            </Modal>
        </Box>
    );
} 