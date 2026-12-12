/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState } from 'react';
import {
    useCreateLanguageMutation,
    useUpdateLanguageMutation,
    useDeleteLanguageMutation
} from '../../../../../hooks/mutations/useLanguageMutations';
import { LanguagesList } from '../languages-list/LanguagesList';
import { LanguageFormModal } from '../language-form-modal/LanguageFormModal';
import { DeleteLanguageModal } from '../delete-language-modal/DeleteLanguageModal';
import { Button, Group, Paper, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@tabler/icons-react';
import { useAdminLanguagesList } from '../../../../../hooks/useLanguages';
import { PageHeader } from '../../../shared/common/PageHeader';
import { useAuthUser } from '../../../../../hooks/useUserData';
import { PERMISSIONS } from '../../../../../types/auth/jwt-payload.types';
import { ShowDeletedSwitch } from '../../shared/deleted-items';
import { deletedFilterFor } from '../../../../../utils/deleted.utils';
import { getApiErrorCode } from '../../../../../utils/api-error-texts';
import { getApiErrorText } from '../../../../../utils/mutation-error-handler';

export function LanguagesPage() {
    const [showDeleted, setShowDeleted] = useState(false);
    const [languageFormModal, setLanguageFormModal] = useState<{
        opened: boolean;
        mode: 'create' | 'edit';
        languageId?: number;
    }>({
        opened: false,
        mode: 'create',
        languageId: undefined,
    });

    const [deleteModal, setDeleteModal] = useState<{
        opened: boolean;
        languageId?: number;
        languageName?: string;
        languageLocale?: string;
        serverError?: string | null;
    }>({
        opened: false,
        languageId: undefined,
        languageName: undefined,
        languageLocale: undefined,
        serverError: null,
    });

    const { languages, isLoading, error } = useAdminLanguagesList({
        deleted: deletedFilterFor(showDeleted),
    });
    // admin.language.update covers create, update, delete and restore; without it the screen is read-only.
    const { permissionChecker } = useAuthUser();
    const canChange = permissionChecker?.hasPermission(PERMISSIONS.ADMIN_LANGUAGE_UPDATE) ?? false;

    // Mutations
    const _createLanguageMutation = useCreateLanguageMutation();
    const _updateLanguageMutation = useUpdateLanguageMutation();
    // Notifications off here so `409 language_is_default` can show in the modal instead of a toast.
    const deleteLanguageMutation = useDeleteLanguageMutation({ showNotifications: false });

    // Handle create language
    const handleCreateLanguage = () => {
        setLanguageFormModal({
            opened: true,
            mode: 'create',
            languageId: undefined,
        });
    };

    // Handle edit language
    const handleEditLanguage = (languageId: number) => {
        setLanguageFormModal({
            opened: true,
            mode: 'edit',
            languageId,
        });
    };

    // Handle delete language
    const handleDeleteLanguage = (languageId: number, languageName: string, languageLocale: string) => {
        setDeleteModal({
            opened: true,
            languageId,
            languageName,
            languageLocale,
            serverError: null,
        });
    };

    const handleConfirmDelete = () => {
        if (deleteModal.languageId) {
            deleteLanguageMutation.mutate(deleteModal.languageId, {
                onSuccess: () => {
                    notifications.show({
                        title: 'Language marked as deleted',
                        message: 'It is hidden from every list and picker. You can restore it with "Show deleted".',
                        color: 'green',
                    });
                    setDeleteModal({
                        opened: false,
                        languageId: undefined,
                        languageName: undefined,
                        languageLocale: undefined,
                        serverError: null,
                    });
                },
                onError: (err: unknown) => {
                    const message = getApiErrorText(err) ?? 'Failed to delete language';
                    if (getApiErrorCode(err) === 'language_is_default') {
                        setDeleteModal((prev) => ({
                            ...prev,
                            serverError: message,
                        }));
                        return;
                    }
                    notifications.show({ title: 'Error', message, color: 'red' });
                    setDeleteModal((prev) => ({ ...prev, serverError: message }));
                },
            });
        }
    };

    return (
      <Paper radius="md">
        <Stack gap="md">
          {/* Standardized Header */}
          <PageHeader
            title="Languages"
            subtitle="Manage available languages and locales"
            badge={languages.length}
            badgeLoading={isLoading}
            badgeAriaLabel="languages"
          >
            <Group gap="md" align="center">
              {canChange && (
                <ShowDeletedSwitch
                  checked={showDeleted}
                  onChange={setShowDeleted}
                  itemsLabel="languages"
                  layout="inline"
                  disabled={isLoading}
                />
              )}
              {canChange && (
                <Button
                  leftSection={<IconPlus size={16} />}
                  onClick={handleCreateLanguage}
                >
                  Add Language
                </Button>
              )}
            </Group>
          </PageHeader>
          <LanguagesList
            languages={languages}
            isLoading={isLoading}
            error={error}
            onCreateLanguage={canChange ? handleCreateLanguage : undefined}
            onEditLanguage={canChange ? handleEditLanguage : undefined}
            onDeleteLanguage={canChange ? handleDeleteLanguage : undefined}
            mayRestore={canChange}
          />

          <LanguageFormModal
            opened={languageFormModal.opened}
            onClose={() =>
              setLanguageFormModal({
                opened: false,
                mode: "create",
                languageId: undefined,
              })
            }
            mode={languageFormModal.mode}
            languageId={languageFormModal.languageId}
          />

          <DeleteLanguageModal
            opened={deleteModal.opened}
            onClose={() =>
              setDeleteModal({
                opened: false,
                languageId: undefined,
                languageName: undefined,
                languageLocale: undefined,
                serverError: null,
              })
            }
            onConfirm={handleConfirmDelete}
            languageName={deleteModal.languageName || ""}
            languageLocale={deleteModal.languageLocale || ""}
            serverError={deleteModal.serverError}
            isLoading={deleteLanguageMutation.isPending}
          />
        </Stack>
      </Paper>
    );
}
