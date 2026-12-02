/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Menu } from "@mantine/core";
import { IconEye, IconPlayerPlay, IconTrash, IconQuestionMark } from "@tabler/icons-react";
import { isDeliveryUnknownJob, isJobActionAllowed } from "./job-status";
import { useScheduledJobRights } from "./useScheduledJobRights";

interface IScheduledJobActionsMenuItemsProps {
  jobId: number;
  status: string;
  statusCode?: string | null;
  description: string;
  onViewJob?: (jobId: number) => void;
  onExecuteJob?: (jobId: number) => void;
  onDeleteJob?: (jobId: number, description: string) => void;
  onResolveDelivery?: (jobId: number) => void;
  onActionComplete?: () => void;
}

export function ScheduledJobActionsMenuItems({
  jobId,
  status,
  statusCode,
  description,
  onViewJob,
  onExecuteJob,
  onDeleteJob,
  onResolveDelivery,
  onActionComplete,
}: IScheduledJobActionsMenuItemsProps) {
  const actionsAllowed = isJobActionAllowed(status);
  const { canExecute, canDelete, canManage } = useScheduledJobRights();
  const deliveryUnknown = isDeliveryUnknownJob(status, statusCode);

  return (
    <>
      {onViewJob && (
        <Menu.Item
          leftSection={<IconEye size={14} />}
          onClick={() => {
            onViewJob(jobId);
            onActionComplete?.();
          }}
        >
          View Details
        </Menu.Item>
      )}
      {canManage && deliveryUnknown && onResolveDelivery ? (
        <Menu.Item
          leftSection={<IconQuestionMark size={14} />}
          onClick={() => {
            onResolveDelivery(jobId);
            onActionComplete?.();
          }}
        >
          Resolve delivery
        </Menu.Item>
      ) : null}
      {canExecute && <Menu.Item
        leftSection={<IconPlayerPlay size={14} />}
        onClick={() => {
          onExecuteJob?.(jobId);
          onActionComplete?.();
        }}
        disabled={!actionsAllowed}
      >
        Execute Job
      </Menu.Item>}
      {canDelete && <Menu.Divider />}
      {canDelete && <Menu.Item
        leftSection={<IconTrash size={14} />}
        color="red"
        onClick={() => {
          onDeleteJob?.(jobId, description);
          onActionComplete?.();
        }}
        disabled={!actionsAllowed}
      >
        Delete Job
      </Menu.Item>}
    </>
  );
}
