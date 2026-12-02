/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UsersList } from '../users-list/UsersList';
import { UserFormModal } from '../user-form-modal/UserFormModal';
import { DeleteUserModal } from '../delete-user-modal/DeleteUserModal';
import { CleanUserDataModal } from '../clean-user-data-modal/CleanUserDataModal';
import {
  useDeleteUser,
  useToggleUserBlock,
  useSendActivationMail,
  useImpersonateUser,
  useCleanUserData
} from '../../../../../hooks/useUsers';
import { useAuth } from '../../../../../hooks/useAuth';
import { ROUTES } from '../../../../../config/routes.config';
import {
  useCanReadUsers,
  useCanCreateUsers,
  useCanUpdateUsers,
  useCanDeleteUsers,
  useCanBlockUsers,
  useCanImpersonateUsers
} from '../../../../../hooks/usePermissionChecks';
import { Alert, Box } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';

export function UsersPage() {
  const { isLoading } = useAuth();
  const router = useRouter();

  // Check permissions
  const canReadUsers = useCanReadUsers();
  const canCreateUsers = useCanCreateUsers();
  const canUpdateUsers = useCanUpdateUsers();
  const canDeleteUsers = useCanDeleteUsers();
  const canBlockUsers = useCanBlockUsers();
  const canImpersonateUsers = useCanImpersonateUsers();

  // Always call hooks at the top, before any conditional returns
  // Mutations
  const deleteUserMutation = useDeleteUser();
  const toggleBlockMutation = useToggleUserBlock();
  const sendActivationMailMutation = useSendActivationMail();
  const impersonateUserMutation = useImpersonateUser();
  const cleanUserDataMutation = useCleanUserData();

  const [userFormModal, setUserFormModal] = useState<{
    opened: boolean;
    mode: 'create' | 'edit';
    userId?: number;
  }>({
    opened: false,
    mode: 'create',
    userId: undefined,
  });

  const [deleteModal, setDeleteModal] = useState<{
    opened: boolean;
    userId?: number;
    userEmail?: string;
  }>({
    opened: false,
    userId: undefined,
    userEmail: undefined,
  });

  const [cleanDataModal, setCleanDataModal] = useState<{
    opened: boolean;
    userId?: number;
    userEmail?: string;
  }>({
    opened: false,
    userId: undefined,
    userEmail: undefined,
  });

  // Redirect if no read permission
  useEffect(() => {
    if (!isLoading && !canReadUsers) {
      router.push(ROUTES.NO_ACCESS);
    }
  }, [canReadUsers, isLoading, router]);

  // Show loading while checking permissions
  if (isLoading) {
    return null;
  }

  // Show access denied if no read permission
  if (!canReadUsers) {
    return (
      <Box>
        <Alert
          variant="light"
          color="red"
          title="Access Denied"
          icon={<IconAlertCircle />}
        >
          You don&apos;t have permission to view users.
        </Alert>
      </Box>
    );
  }

  // Handle create user
  const handleCreateUser = () => {
    setUserFormModal({
      opened: true,
      mode: 'create',
      userId: undefined,
    });
  };

  // Handle edit user
  const handleEditUser = (userId: number) => {
    setUserFormModal({
      opened: true,
      mode: 'edit',
      userId,
    });
  };

  // Handle delete user
  const handleDeleteUser = (userId: number, email: string) => {
    setDeleteModal({
      opened: true,
      userId,
      userEmail: email,
    });
  };

  const handleConfirmDelete = () => {
    if (deleteModal.userId) {
      deleteUserMutation.mutate(deleteModal.userId, {
        onSuccess: () => {
          setDeleteModal({ opened: false, userId: undefined, userEmail: undefined });
        },
      });
    }
  };

  // Handle toggle user block
  const handleToggleBlock = (userId: number, blocked: boolean) => {
    toggleBlockMutation.mutate({ 
      userId, 
      data: { blocked } 
    });
  };

  // Handle send activation mail
  const handleSendActivationMail = (userId: number) => {
    sendActivationMailMutation.mutate(userId);
  };

  // Handle impersonate user
  const handleImpersonateUser = (userId: number) => {
    impersonateUserMutation.mutate(userId);
  };

  // Handle clean user data
  const handleCleanUserData = (userId: number, email: string) => {
    setCleanDataModal({
      opened: true,
      userId,
      userEmail: email,
    });
  };

  const handleConfirmCleanUserData = () => {
    if (cleanDataModal.userId) {
      cleanUserDataMutation.mutate(cleanDataModal.userId, {
        onSuccess: () => {
          setCleanDataModal({ opened: false, userId: undefined, userEmail: undefined });
        },
      });
    }
  };

  return (
    <>
      <UsersList
        onCreateUser={canCreateUsers ? handleCreateUser : undefined}
        onEditUser={canUpdateUsers ? handleEditUser : undefined}
        onDeleteUser={canDeleteUsers ? handleDeleteUser : undefined}
        onToggleBlock={canBlockUsers ? handleToggleBlock : undefined}
        onSendActivationMail={canUpdateUsers ? handleSendActivationMail : undefined}
        onImpersonateUser={canImpersonateUsers ? handleImpersonateUser : undefined}
        onCleanUserData={canUpdateUsers ? handleCleanUserData : undefined}
        permissions={{
          canRead: canReadUsers,
          canCreate: canCreateUsers,
          canUpdate: canUpdateUsers,
          canDelete: canDeleteUsers,
          canBlock: canBlockUsers,
          // One right for both directions: the block route needs admin.user.block.
          canUnblock: canBlockUsers,
          canImpersonate: canImpersonateUsers,
        }}
      />
      
      <UserFormModal
        opened={userFormModal.opened}
        onClose={() => setUserFormModal({ opened: false, mode: 'create', userId: undefined })}
        mode={userFormModal.mode}
        userId={userFormModal.userId}
      />

      <DeleteUserModal
        opened={deleteModal.opened}
        onClose={() => setDeleteModal({ opened: false, userId: undefined, userEmail: undefined })}
        onConfirm={handleConfirmDelete}
        userEmail={deleteModal.userEmail || ''}
        isLoading={deleteUserMutation.isPending}
      />

      <CleanUserDataModal
        opened={cleanDataModal.opened}
        onClose={() => setCleanDataModal({ opened: false, userId: undefined, userEmail: undefined })}
        onConfirm={handleConfirmCleanUserData}
        userEmail={cleanDataModal.userEmail || ''}
        isLoading={cleanUserDataMutation.isPending}
      />
    </>
  );
} 