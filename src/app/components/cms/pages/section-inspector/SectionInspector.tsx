/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import {
    Anchor,
    Box,
    Modal,
    Stack,
    Group,
    Text,
    TextInput,
    Button,
    Alert,
    List,
    Loader,
} from '@mantine/core';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useSectionDetails } from '../../../../../hooks/useSectionDetails';
import { useSectionDataVariables } from '../../../../../hooks/useSectionDataVariables';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { useUpdateSectionMutation, useDeleteSectionMutation } from '../../../../../hooks/mutations';
import { type IUpdateSectionRequest } from '../../../../../types/requests/admin/update-section.types';
import { useSectionPages } from '../../../../../hooks/useSectionUtility';
import { exportSection } from '../../../../../api/admin/section.api';
import { downloadJsonFile, generateExportFilename } from '../../../../../utils/export-import.utils';
import { validateName, getNameValidationError } from '../../../../../utils/name-validation.utils';
import { formListFieldLabel, getFormListConfigProblems, type IFormListConfigProblem } from '../../../../../utils/form-list-config-problems.utils';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { OPTION_STYLE_CONFIGS, type TOptionStyleName } from '@selfhelp/shared';
import { REACT_QUERY_CONFIG } from '../../../../../config/react-query.config';
import { InspectorLayout } from '../../shared/inspector-layout/InspectorLayout';
import { SectionInspectorHeader } from './SectionInspectorHeader';
import { useSectionFormStore, type ISectionFormState, type TItemTexts } from '../../../../store/sectionFormStore';
import { SectionInfoPanel } from './section-field-groups';
import { SectionFieldPanels } from './SectionFieldPanels';
import { usePageEditRights } from '../page-rights/PageRightsContext';
import { isStaleConflictHeld } from '../../../../../utils/page-edit-conflict.utils';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import {
    buildItemTextEntries,
    itemTextsFromAnswer,
    labelsFromItemTexts,
    validateSerializedOptionConfiguration,
} from '../../shared/field-components/option-catalog-editor.utils';
import { buildStructureItemTextEntries } from '../../shared/text-entry/structure-texts.utils';
import { StructureTextsProvider, type IStructureTextsContextValue } from '../../shared/text-entry/StructureTextInput';
import { FormListSourceProvider } from '../../shared/field-components/form-list/FormListSourceContext';
import { useLiveFormListSource } from '../../shared/field-components/form-list/useLiveFormListSource';

interface ISectionInspectorProps {
    pageId: number | null;
    sectionId: number | null;
}


export const SectionInspector = React.memo(function SectionInspector({ pageId, sectionId }: ISectionInspectorProps) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [deleteModalOpened, setDeleteModalOpened] = useState(false);
    // Saving needs the update right on the page; deleting a section for good also
    // admin.page.delete (the right of the route `admin_sections_destroy`).
    const { canUpdate } = usePageEditRights();
    const { permissionChecker } = useAuthUser();
    const canDeleteSection = canUpdate && (permissionChecker?.hasPermission(PERMISSIONS.ADMIN_PAGE_DELETE) ?? false);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');
    const [activeLanguageTab, setActiveLanguageTab] = useState<string>('');
    // What the server refused when a list section was saved (nothing was stored).
    const [listProblems, setListProblems] = useState<IFormListConfigProblem[]>([]);

    // Actions don't trigger re-renders, only used for updating
    const setFormValues = useSectionFormStore((state) => state.setFormValues);

    // For comparison, keep original values in a ref to avoid re-renders
    const originalValuesRef = React.useRef<ISectionFormState>({
        sectionName: '',
        properties: {},
        fields: {},
        itemTexts: {},
    });

    // Fetch section details
    const {
        data: sectionDetailsData,
        isLoading: sectionLoading,
        error: sectionError,
    } = useSectionDetails(pageId, sectionId, !!pageId && !!sectionId);

    // Interpolation variable picker — fetched separately (and fresh) from the
    // section payload so a data column added by a later form submission appears
    // immediately, without re-saving the section (issue #56).
    const { data: dataVariablesData } = useSectionDataVariables(sectionId, !!sectionId);

    // Fetch languages
    // The language visitors fall back to when the editing language has no text: the CMS default the server marks (D261).
    const { languages: languagesData, isLoading: languagesLoading, defaultLanguage } = usePublicLanguages();

    // Update mutation
    const updateSectionMutation = useUpdateSectionMutation({
        showNotifications: true,
        pageId: pageId || undefined,
        onError: (error) => {
            setListProblems(getFormListConfigProblems(error));
        },
        onSuccess: () => {
            setListProblems([]);
            setFormValues({ ...useSectionFormStore.getState() }); // Update store to reflect changes
            if (pageId) {
                void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_FIELDS(pageId) });
                void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.SECTION_DETAILS(pageId, sectionId) });
                void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PAGE_BY_KEYWORD_ALL });
                void queryClient.invalidateQueries({ queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.FRONTEND_PAGES_ALL });
            }
        }
    });

    const isRefContainer = sectionDetailsData?.section?.style?.name === 'ref-container';

    const {
        data: sectionPages,
        isLoading: isSectionPagesLoading,
    } = useSectionPages(sectionId ? [sectionId] : [], deleteModalOpened && isRefContainer);

    // Delete mutation
    const deleteSectionMutation = useDeleteSectionMutation({
        showNotifications: true,
        onSuccess: () => {
            setDeleteModalOpened(false);
            setDeleteConfirmText('');
            const currentPath = window.location.pathname;
            const pathParts = currentPath.split('/');
            const adminIndex = pathParts.indexOf('admin');
            const pagesIndex = pathParts.indexOf('pages', adminIndex);
            if (pagesIndex !== -1 && pathParts[pagesIndex + 1]) {
                const pageKeyword = pathParts[pagesIndex + 1];
                const newPath = `/admin/pages/${pageKeyword}`;
                router.push(newPath, { scroll: false });
            }
        }
    });

    // Set active language tab
    useEffect(() => {
        if (languagesData.length > 0 && !activeLanguageTab) {
            setActiveLanguageTab(languagesData[0].id.toString());
        }
    }, [languagesData, activeLanguageTab]);

    // Load section data into store
    useEffect(() => {
        if (!sectionDetailsData || languagesData.length === 0) return;
        // A write was refused as stale (C8): the draft was reloaded, but the person's unsaved values stay on screen.
        if (isStaleConflictHeld(pageId)) return;

        const { section, fields } = sectionDetailsData;

        const contentFields = fields.filter(field => field.translatable);
        const propertyFields = fields.filter(field => !field.translatable);

        // Build content fields: only the texts that are stored. A language without a text stays empty (it inherits
        // the default language's text and shows the field's default as placeholder).
        const contentFieldsObject: Record<string, Record<number, string>> = {};
        contentFields.forEach(field => {
            contentFieldsObject[field.name] = {};
            languagesData.forEach(lang => {
                contentFieldsObject[field.name][lang.id] = '';
            });

            if (field.translations && field.translations.length > 0) {
                field.translations.forEach(translation => {
                    const language = languagesData.find(l => l.id === translation.language_id);
                    if (language) {
                        contentFieldsObject[field.name][language.id] = translation.content ?? '';
                    }
                });
            }
        });

        // Build property fields: the stored value, else the field's default. The five settings (condition,
        // data_config, css, css_mobile, debug) are properties like the others.
        const propertyFieldsObject: Record<string, string | boolean> = {};
        const itemTextsObject: TItemTexts = {};
        propertyFields.forEach(field => {
            const value = field.value ?? field.default_value ?? '';
            if (field.item_texts !== undefined) {
                itemTextsObject[field.name] = itemTextsFromAnswer(field.item_texts);
            }

            if (field.type === 'checkbox') {
                propertyFieldsObject[field.name] = value === '1' || value === 'true' || value === 'on';
            } else {
                propertyFieldsObject[field.name] = value;
            }
        });

        const newFormValues: ISectionFormState = {
            sectionName: section.name,
            properties: propertyFieldsObject,
            fields: contentFieldsObject,
            itemTexts: itemTextsObject,
        };

        setFormValues(newFormValues);
        originalValuesRef.current = newFormValues; // Update ref
    }, [sectionDetailsData, languagesData, setFormValues, pageId]);

    const hasMultipleLanguages = useMemo(() => languagesData.length > 1, [languagesData.length]);

    const dataVariables = useMemo(() =>
        dataVariablesData || {},
        [dataVariablesData]
    );

    const contentFields = useMemo(() =>
        sectionDetailsData?.fields?.filter(field => field.translatable) || [],
        [sectionDetailsData?.fields]
    );

    const propertyFields = useMemo(() =>
        sectionDetailsData?.fields?.filter(field => !field.translatable) || [],
        [sectionDetailsData?.fields]
    );

    const fields = sectionDetailsData?.fields || [];
    const structureTexts = useMemo<IStructureTextsContextValue | null>(() => {
        const language = languagesData.find((entry) => String(entry.id) === activeLanguageTab) ?? languagesData[0];
        if (!language) {
            return null;
        }
        const savedValues: Record<string, string | null | undefined> = {};
        for (const field of sectionDetailsData?.fields ?? []) {
            if (!field.translatable) {
                savedValues[field.name] = field.value;
            }
        }
        return { language, defaultLanguage, savedValues, dataVariables };
    }, [languagesData, activeLanguageTab, defaultLanguage, sectionDetailsData?.fields, dataVariables]);
    const liveListSource = useLiveFormListSource(sectionDetailsData?.list_source);
    const fieldErrors = useMemo(() => {
        const map: Record<string, string> = {};
        for (const problem of listProblems) {
            if (map[problem.field] === undefined) {
                map[problem.field] = problem.message;
            }
        }
        return map;
    }, [listProblems]);

    // Save handler
    const handleSave = useCallback(async () => {
        if (!sectionId || !sectionDetailsData || !languagesData.length || !pageId) return;

        const currentSectionName = useSectionFormStore.getState().sectionName;

        if (currentSectionName !== originalValuesRef.current.sectionName) {
            const validation = validateName(currentSectionName);
            if (!validation.isValid) {
                notifications.show({
                    title: 'Invalid Section Name',
                    message: validation.error || getNameValidationError(),
                    color: 'red'
                });
                return;
            }
        }

        const styleName = sectionDetailsData.section.style?.name;
        const optionStyleConfig = styleName && styleName in OPTION_STYLE_CONFIGS
            ? OPTION_STYLE_CONFIGS[styleName as TOptionStyleName]
            : null;
        if (optionStyleConfig !== null) {
            const storeState = useSectionFormStore.getState();
            const validationIssues = validateSerializedOptionConfiguration(
                String(storeState.properties[optionStyleConfig.catalogField] ?? ''),
                labelsFromItemTexts(storeState.itemTexts[optionStyleConfig.catalogField]),
                languagesData,
                defaultLanguage,
            );
            if (validationIssues.length > 0) {
                const visibleIssues = validationIssues.slice(0, 3).map((issue) => issue.message);
                const remainingCount = validationIssues.length - visibleIssues.length;
                notifications.show({
                    title: 'Invalid option configuration',
                    message: [
                        ...visibleIssues,
                        ...(remainingCount > 0 ? [`${remainingCount} more error${remainingCount === 1 ? '' : 's'}.`] : []),
                    ].join(' '),
                    color: 'red',
                });
                return;
            }
        }

        const submitData: IUpdateSectionRequest = {
            contentFields: [],
            propertyFields: [],
        };

        if (currentSectionName !== originalValuesRef.current.sectionName) {
            submitData.sectionName = currentSectionName;
        }

        contentFields.forEach(field => {
            const currentFieldValues = useSectionFormStore.getState().fields[field.name] || {};
            languagesData.forEach(language => {
                const currentValue = currentFieldValues[language.id] || '';
                submitData.contentFields.push({
                    fieldId: field.id,
                    languageId: language.id,
                    value: currentValue
                });
            });
        });

        propertyFields.forEach(field => {
            const currentValue = useSectionFormStore.getState().properties[field.name];
            submitData.propertyFields.push({
                fieldId: field.id,
                value: currentValue !== undefined ? currentValue : ''
            });
        });

        // The texts of the items of structured properties (option labels, list control labels, column headers):
        // kept beside the property, written after it is stored
        const itemTextsState = useSectionFormStore.getState();
        const languageIds = languagesData.map((language) => language.id);
        const itemTextEntries = propertyFields.flatMap((field) => {
            const raw = String(itemTextsState.properties[field.name] ?? '');
            const texts = itemTextsState.itemTexts[field.name] ?? {};
            if (field.config?.text_keys && field.config.text_keys.length > 0) {
                return buildStructureItemTextEntries(field.id, raw, field.config.text_keys, texts, languageIds, field.item_texts);
            }
            if (optionStyleConfig !== null && field.name === optionStyleConfig.catalogField) {
                return buildItemTextEntries(field.id, raw, texts, languagesData, field.item_texts);
            }
            return [];
        });
        if (itemTextEntries.length > 0) {
            submitData.itemTexts = itemTextEntries;
        }

        try {
            await updateSectionMutation.mutateAsync({
                pageId,
                sectionId,
                sectionData: submitData
            });
        } catch {
            // Error handled by mutation
        }
    }, [sectionId, sectionDetailsData, languagesData, defaultLanguage, pageId, updateSectionMutation, contentFields, propertyFields]);

    const handleDeleteSection = useCallback(() => {
        if (!sectionId || !sectionDetailsData || !pageId) return;

        if (deleteConfirmText === sectionDetailsData.section.name) {
            deleteSectionMutation.mutate({ sectionId });
        }
    }, [sectionId, sectionDetailsData, pageId, deleteConfirmText, deleteSectionMutation]);

    const handleExportSection = useCallback(async () => {
        if (!sectionId || !sectionDetailsData || !pageId) return;

        try {
            const response = await exportSection(pageId, sectionId);
            const filename = generateExportFilename(`section_${sectionDetailsData.section.name}_${sectionId}`);
            downloadJsonFile(response.data.sectionsData, filename);
        } catch {
            // Error handled
        }
    }, [sectionId, sectionDetailsData, pageId]);

    // Style-descriptor badges shown on their own row (the section ID is a separate
    // neutral pill next to the title, so it is intentionally not in this list).
    const headerBadges = useMemo(() => {
        if (!sectionDetailsData) return [];
        const { section } = sectionDetailsData;
        return [
            { label: section.style.name.toUpperCase(), color: 'blue' },
            ...(section.style.canHaveChildren ? [{ label: 'CAN HAVE CHILDREN', color: 'green' }] : []),
        ];
    }, [sectionDetailsData]);

    // All header actions share one disabled state: no section, or a save/delete in
    // flight. (Export/Delete are now also blocked during a save, so an in-flight
    // write can't race an export or a deletion.)
    const actionsDisabled = !sectionId || updateSectionMutation.isPending || deleteSectionMutation.isPending;

    if (!sectionId) {
        return (
            <InspectorLayout
                header={<></>}
                emptyState={{
                    title: "No Section Selected",
                    description: "Select a section from the sections list to view and edit its content."
                }}
            >
                <Box p="md">
                    <Text size="sm" c="dimmed">No section selected</Text>
                </Box>
            </InspectorLayout>
        );
    }

    if (sectionLoading || languagesLoading) {
        return (
            <InspectorLayout
                header={<></>}
                loading={true}
                loadingText="Loading section details..."
            >
                <></>
            </InspectorLayout>
        );
    }

    if (sectionError) {
        return (
            <InspectorLayout
                header={<></>}
                error={sectionError.message}
            >
                <Box p="md">
                    <Text size="sm" c="dimmed">Error loading section</Text>
                </Box>
            </InspectorLayout>
        );
    }

    if (!sectionDetailsData) {
        return (
            <InspectorLayout
                header={<></>}
                error="The selected section could not be found."
            >
                <Box p="md">
                    <Text size="sm" c="dimmed">Section not found</Text>
                </Box>
            </InspectorLayout>
        );
    }

    const { section } = sectionDetailsData;

    return (
        <>
            <InspectorLayout
                header={
                    <SectionInspectorHeader
                        title={section.name}
                        idLabel={`ID ${section.id}`}
                        badges={headerBadges}
                        onSave={canUpdate ? handleSave : undefined}
                        onExport={handleExportSection}
                        onDelete={canDeleteSection ? () => setDeleteModalOpened(true) : undefined}
                        saving={updateSectionMutation.isPending}
                        disabled={actionsDisabled}
                    />
                }
            >
                {/* Section Information */}
                <SectionInfoPanel section={section} dataTable={sectionDetailsData.data_table} />

                {listProblems.length > 0 && (
                    <Alert color="red" variant="light" title="This list was not saved" role="alert" mb="sm">
                        <List size="sm" spacing={4}>
                            {listProblems.map((problem, index) => (
                                <List.Item key={`${problem.field}-${index}`}>
                                    <b>{formListFieldLabel(problem.field)}:</b> {problem.message}
                                </List.Item>
                            ))}
                        </List>
                    </Alert>
                )}

                {/* Searchable field panels. An entry list's editors pick its columns by name from `list_source`
                    (live when Data table is changed but not yet saved). */}
                <StructureTextsProvider value={structureTexts}>
                <FormListSourceProvider source={liveListSource}>
                    <SectionFieldPanels
                        key={sectionId}
                        sectionId={sectionId}
                        fields={fields}
                        styleName={section.style.name}
                        ownedDataTable={sectionDetailsData.data_table}
                        languagesData={languagesData}
                        defaultLanguage={defaultLanguage}
                        activeLanguageTab={activeLanguageTab}
                        onLanguageTabChange={setActiveLanguageTab}
                        dataVariables={dataVariables}
                        hasMultipleLanguages={hasMultipleLanguages}
                        fieldErrors={fieldErrors}
                    />
                </FormListSourceProvider>
                </StructureTextsProvider>
            </InspectorLayout>

            {/* Delete Modal */}
            <Modal
                opened={deleteModalOpened}
                onClose={() => {
                    setDeleteModalOpened(false);
                    setDeleteConfirmText('');
                }}
                title="Delete Section"
                centered
            >
                <Stack gap="md">
                    {!isRefContainer && (
                        <Alert color="red" title="Warning">
                            This action cannot be undone. The section and all its content will be permanently deleted.
                        </Alert>
                    )}

                    {isRefContainer && (
                        <>
                            {isSectionPagesLoading ? (
                                <Group justify="center" p="sm">
                                    <Loader size="sm" />
                                    <Text size="sm">Checking page usage...</Text>
                                </Group>
                            ) : sectionPages && sectionPages.length > 0 ? (
                                <>
                                    {(() => {
                                        const otherPages = sectionPages.filter((p) => p.id !== pageId);
                                        const publishedOtherPages = otherPages.filter((p) => p.isPublished);
                                        return (
                                            <>
                                                <Alert color="red" title="Reference Container">
                                                    <Stack gap="xs">
                                                        {otherPages.length > 0 ? (
                                                            <>
                                                                <Text size="sm">
                                                                    Besides this page, this reference container is also used on the following page{otherPages.length > 1 ? 's' : ''}. Deleting it will remove it from all of them immediately and cannot be undone.
                                                                </Text>
                                                                <List size="sm" withPadding>
                                                                    {otherPages.map((page) => (
                                                                        <List.Item key={page.id}>
                                                                            <Anchor
                                                                                size="sm"
                                                                                fw={500}
                                                                                href={`/admin/pages/${page.keyword}`}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                            >
                                                                                {page.keyword}
                                                                            </Anchor>
                                                                        </List.Item>
                                                                    ))}
                                                                </List>
                                                            </>
                                                        ) : (
                                                            <Text size="sm">
                                                                This reference container is only used on this page. Deleting it will remove it permanently and cannot be undone.
                                                            </Text>
                                                        )}
                                                    </Stack>
                                                </Alert>
                                                {publishedOtherPages.length > 0 && (
                                                    <Alert color="yellow" title="Published pages affected">
                                                        <Stack gap="xs">
                                                            <Text size="sm">The following published pages will need to be republished for the change to be visible to end users:</Text>
                                                            <List size="sm" withPadding>
                                                                {publishedOtherPages.map((page) => (
                                                                    <List.Item key={page.id}>
                                                                        <Anchor
                                                                            size="sm"
                                                                            fw={500}
                                                                            href={`/admin/pages/${page.keyword}`}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                        >
                                                                            {page.keyword}
                                                                        </Anchor>
                                                                    </List.Item>
                                                                ))}
                                                            </List>
                                                        </Stack>
                                                    </Alert>
                                                )}
                                            </>
                                        );
                                    })()}
                                </>
                            ) : (
                                <Alert color="red" title="Warning">
                                    This action cannot be undone. The section and all its content will be permanently deleted.
                                </Alert>
                            )}
                        </>
                    )}

                    <Text size="sm">
                        To confirm deletion, please type the section name: <strong>{section.name}</strong>
                    </Text>

                    <TextInput aria-label="Section name to confirm"
                        placeholder="Enter section name to confirm"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.currentTarget.value)}
                    />

                    <Group justify="flex-end" gap="sm">
                        <Button
                            variant="light"
                            onClick={() => {
                                setDeleteModalOpened(false);
                                setDeleteConfirmText('');
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            color="red"
                            onClick={handleDeleteSection}
                            disabled={deleteConfirmText !== section.name}
                            loading={deleteSectionMutation.isPending}
                        >
                            Delete Section
                        </Button>
                    </Group>
                </Stack>
            </Modal>
        </>
    );
});
