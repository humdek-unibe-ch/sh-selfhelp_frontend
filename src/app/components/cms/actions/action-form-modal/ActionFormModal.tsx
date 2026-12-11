/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, List, LoadingOverlay, Select, Stack, TextInput } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import classes from './ActionFormModal.module.css';
import { useCreateAction, useActionDetails, useUpdateAction } from '../../../../../hooks/useActions';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import type { ICreateActionRequest, IUpdateActionRequest, IActionTranslationRequest, IActionConfig } from '../../../../../types/requests/admin/actions.types';
import { useLookupsByType } from '../../../../../hooks/useLookups';
import { ACTION_TRIGGER_TYPES } from '../../../../../constants/lookups.constants';
import dynamic from 'next/dynamic';
import { useDataTables } from '../../../../../hooks/useData';
import { useInterpolationVariables } from '../../../../../hooks/useInterpolationVariables';
import { ActionConfigBuilder } from '../action-config-builder/ActionConfigBuilder';
import { ActionTriggerFields } from '../action-triggers/ActionTriggerFields';
import {
    buildActionWriteTableFields,
    isRecordTriggerCode,
    resolveTriggerCode,
    triggerValidationMissing,
} from '../action-triggers/trigger-utils';
import type { IActionTriggerConfig } from '../../../../../shared';
import { RandomizationSummaryBlock } from '../action-randomization/RandomizationSummaryBlock';
import { ArmLockDialog, QueuedJobsDecisionDialog } from '../decisions';
import { useActionSaveFlow } from './useActionSaveFlow';
import { ARMS_HIDDEN_EXPLANATION, ARMS_HIDDEN_TEXT, isApiErrorCode } from '../../../../../utils/api-error-texts';
import { useAllGroups } from '../../../../../hooks/useGroups';
import { sanitizeActionConfigOnLoad } from '../action-config-builder/sanitize-config';
import { NOTIFICATION_JOB_TYPES, notificationTranslationBase, plainTextOf } from '../action-config-builder/config-keys';

const DEFAULT_ACTION_CONFIG: IActionConfig = {
  blocks: [{
    block_name: 'Block',
    jobs: [{
      job_name: 'Job',
      job_type: 'notification',
      schedule_time: {
        job_schedule_types: 'immediately'
      },
      notification: {
        notification_types: 'email',
        recipient: '{{recipient.email}}',
        subject: 'block_0.job_0.notification.subject',
        body: 'block_0.job_0.notification.body'
      }
    }]
  }]
};

const GROUP_JOB_TYPES: readonly string[] = ['add_group', 'remove_group'];
const REMINDER_JOB_TYPES: readonly string[] = ['notification_with_reminder', 'notification_with_reminder_for_diary'];

const _MonacoFieldEditor = dynamic(() => import('../../shared/monaco-field-editor/MonacoFieldEditor').then(m => m.MonacoFieldEditor), { ssr: false });

interface IActionFormModalProps {
  opened: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  actionId?: number;
}

export function ActionFormModal({ opened, onClose, mode, actionId }: IActionFormModalProps) {
  const { data: details, isLoading: isDetailsLoading, error: detailsError, isError: isDetailsError } = useActionDetails(actionId || 0, { enabled: opened && mode === 'edit' });
  const createMutation = useCreateAction();
  const updateMutation = useUpdateAction(actionId || 0);
  const saveFlow = useActionSaveFlow(updateMutation);

  const triggerLookups = useLookupsByType(ACTION_TRIGGER_TYPES);
  const triggerData = useMemo(() => triggerLookups.map(l => ({ value: String(l.id), label: l.lookupValue })), [triggerLookups]);

  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState<string>('finished');
  const [dataTableId, setDataTableId] = useState<string>('');
  const [triggerConfig, setTriggerConfig] = useState<IActionTriggerConfig>({});
  const [configObj, setConfigObj] = useState<IActionConfig>(DEFAULT_ACTION_CONFIG);
  const [actionTranslations, setActionTranslations] = useState<{ [key: string]: { [languageId: number]: string } }>({});
  const lastBuilderJsonRef = useRef<string>(JSON.stringify(DEFAULT_ACTION_CONFIG));

  // Every group, for the group pickers of the triggers and the stop rules. The create
  // modal stays mounted on the Actions page, so the list is read while an editor is
  // open, not on every visit. A caller without `admin.group.read` gets empty pickers:
  // the refused read ends as a query error, not as an unhandled rejection.
  const { data: allGroups } = useAllGroups({ enabled: opened });
  const groupOptions = useMemo(
    () => (allGroups?.groups ?? []).map((g) => ({ value: String(g.id), label: g.name })),
    [allGroups]
  );

  const { data: tables } = useDataTables();
  const dataTablesOptions = useMemo(
    () => (tables?.dataTables || []).map((t) => ({ value: String(t.id), label: t.displayName || t.name })),
    [tables]
  );

  const triggerCode = resolveTriggerCode(trigger, triggerLookups);
  // A new action starts with the code `finished`; the options are keyed by lookup id.
  const selectedTriggerId = String(triggerLookups.find((l) => l.lookupCode === trigger)?.id ?? trigger);
  const recordTableIdForSchedule = isRecordTriggerCode(triggerCode)
    ? Number(dataTableId) || undefined
    : undefined;

  const { data: actionDataVariables } = useInterpolationVariables(
    'action',
    Number(dataTableId) || null,
    opened
  );

  const handleConfigChange = useCallback((cfg: IActionConfig) => {
    const next = JSON.stringify(cfg);
    if (next !== lastBuilderJsonRef.current) {
      lastBuilderJsonRef.current = next;
      setConfigObj(cfg);
    }
  }, []);

  const handleTranslationsChange = useCallback((translations: { [key: string]: { [languageId: number]: string } }) => {
    setActionTranslations(translations);
  }, []);

  useEffect(() => {
    if (mode === 'edit' && details && opened) {
      try {
        lastBuilderJsonRef.current = JSON.stringify(details.config || { blocks: [] });
      } catch {
        lastBuilderJsonRef.current = JSON.stringify({ blocks: [] });
      }
    } else if (mode === 'create' && opened) {
      lastBuilderJsonRef.current = JSON.stringify(DEFAULT_ACTION_CONFIG);
    }
  }, [mode, details, opened]);

  const syncSignature = `${mode}|${opened ? 'open' : 'closed'}|${actionId ?? ''}|${details ? 'ready' : 'loading'}`;
  const [lastSyncSignature, setLastSyncSignature] = useState<string | null>(null);
  if (lastSyncSignature !== syncSignature) {
    setLastSyncSignature(syncSignature);
    if (opened && mode === 'edit' && details) {
      setName(details.name || '');
      const triggerId = details.action_trigger_type?.id;
      setTrigger(triggerId ? String(triggerId) : 'finished');
      setConfigObj(sanitizeActionConfigOnLoad(details.config ?? { blocks: [] }));
      const dtId = details.data_table?.id ?? details.id_data_tables;
      setDataTableId(dtId ? String(dtId) : '');
      setTriggerConfig(details.trigger_config ?? {});
    } else if (opened && mode === 'create') {
      setName('');
      setTrigger('finished');
      setDataTableId('');
      setTriggerConfig({});
      setConfigObj(DEFAULT_ACTION_CONFIG);
    }
  }

  const armsHidden = mode === 'edit' && isDetailsError && isApiErrorCode(detailsError, 'arms_hidden', 403);

  const isSaving = createMutation.isPending || updateMutation.isPending || saveFlow.dialog.isLoading;

  const missingRequirements = useMemo(() => {
    const missing: string[] = [];
    if (!name.trim()) missing.push('Action name');
    missing.push(...triggerValidationMissing(triggerCode, dataTableId, triggerConfig));

    const hasTranslationContent = (key: string | undefined): boolean => {
      if (!key) return false;
      const perLanguage = actionTranslations[key];
      return !!perLanguage && Object.values(perLanguage).some((v) => typeof v === 'string' && v.trim().length > 0);
    };

    // A subject or body is a text key with texts per language, or a plain text (an action written through the API: the
    // server sends a value that names no text as it is), which is its own content.
    const hasText = (value: string | undefined, derivedKey: string): boolean =>
      plainTextOf(value, actionTranslations) !== null || hasTranslationContent(value || derivedKey);

    const configError = (() => {
      const blocks = configObj?.blocks || [];
      if (blocks.length === 0) return 'At least one block';
      for (const [bIndex, block] of blocks.entries()) {
        if (!block.jobs || block.jobs.length === 0) return 'At least one job in every block';
        for (const [jIndex, job] of block.jobs.entries()) {
          if (!job.job_name?.trim()) return 'Job name';
          if (!job.job_type) return 'Job type';
          if (!job.schedule_time?.job_schedule_types) return 'Schedule type';
          if (NOTIFICATION_JOB_TYPES.includes(job.job_type)) {
            if (!job.notification?.recipient?.trim()) return 'Notification recipient';
            const tBase = notificationTranslationBase(block, job, bIndex, jIndex);
            if (!hasText(job.notification?.subject, `${tBase}.subject`)) return 'Notification subject';
            if (!hasText(job.notification?.body, `${tBase}.body`)) return 'Notification body';
          }
          if (GROUP_JOB_TYPES.includes(job.job_type) && !job.job_add_remove_groups?.length) return 'Group to add or remove';
          // Without its text the server would send the text key itself to the participant.
          if (REMINDER_JOB_TYPES.includes(job.job_type)) {
            for (const [rIndex, reminder] of (job.reminders ?? []).entries()) {
              const rBase = notificationTranslationBase(block, job, bIndex, jIndex, reminder, rIndex);
              if (!hasText(reminder.notification?.subject, `${rBase}.subject`)) return `Subject of reminder ${rIndex + 1}`;
              if (!hasText(reminder.notification?.body, `${rBase}.body`)) return `Body of reminder ${rIndex + 1}`;
            }
          }
        }
      }
      return null;
    })();
    if (configError) missing.push(configError);

    return missing;
  }, [name, triggerCode, dataTableId, triggerConfig, configObj, actionTranslations]);

  const isFormValid = missingRequirements.length === 0;

  const buildPayload = useCallback((): ICreateActionRequest | IUpdateActionRequest => {
    const parsed = configObj || null;
    const tableFields = buildActionWriteTableFields(triggerCode, dataTableId, triggerConfig);

    const translations: IActionTranslationRequest[] = Object.keys(actionTranslations).length > 0
      ? Object.entries(actionTranslations).flatMap(([key, langTranslations]) =>
          Object.entries(langTranslations).map(([langId, content]) => ({
            translation_key: key,
            id_languages: Number(langId),
            content
          }))
        )
      : [];

  return {
      name,
      id_action_trigger_types: Number(trigger) || trigger,
      config: parsed || undefined,
      translations: translations.length > 0 ? translations : undefined,
      ...tableFields,
    };
  }, [actionTranslations, configObj, dataTableId, name, trigger, triggerCode, triggerConfig]);

  const handleSave = async () => {
    const payload = buildPayload();
    if (mode === 'create') {
      await createMutation.mutateAsync(payload as ICreateActionRequest);
      onClose();
      return;
    }
    if (mode === 'edit' && actionId) {
      const saved = await saveFlow.saveEdit(payload as IUpdateActionRequest);
      if (saved) {
        onClose();
      }
    }
  };

  const handleTriggerChange = (value: string | null) => {
    const nextId = value || 'finished';
    // Between two record triggers the table stays (F391); a trigger without a table clears it.
    const keepsTable =
      isRecordTriggerCode(resolveTriggerCode(trigger, triggerLookups)) &&
      isRecordTriggerCode(resolveTriggerCode(nextId, triggerLookups));
    setTrigger(nextId);
    if (!keepsTable) {
      setDataTableId('');
    }
    setTriggerConfig({});
  };

  const showRandomizationSummary =
    mode === 'edit' &&
    details?.randomization_summary &&
    (details.random_seed !== undefined || details.randomization_summary.length > 0);

  return (
    <>
      <ModalWrapper
        opened={opened}
        onClose={onClose}
        title={mode === 'create' ? 'Create Action' : 'Edit Action'}
        size="95%"
        scrollAreaHeight="70vh"
        onSave={armsHidden ? undefined : handleSave}
        onCancel={onClose}
        isLoading={isSaving}
        disabled={armsHidden || !isFormValid}
        saveLabel="Save"
        cancelLabel="Cancel"
      >
        <LoadingOverlay visible={isSaving || (mode === 'edit' && isDetailsLoading)} />
        {armsHidden ? (
          <Alert color="yellow" title={ARMS_HIDDEN_TEXT} icon={<IconAlertTriangle size={16} />}>
            {ARMS_HIDDEN_EXPLANATION}
          </Alert>
        ) : (
          <Stack gap="md">
            {!isFormValid && !isSaving && (
              <Alert
                color="yellow"
                variant="light"
                icon={<IconAlertTriangle size={16} />}
                title="Complete these required fields to enable Save"
              >
                <List size="sm" spacing={2}>
                  {missingRequirements.map((item) => (
                    <List.Item key={item}>{item}</List.Item>
                  ))}
                </List>
              </Alert>
            )}
            {showRandomizationSummary && details?.randomization_summary ? (
              <RandomizationSummaryBlock
                randomizationSummary={details.randomization_summary}
                randomSeed={details.random_seed}
              />
            ) : null}
            <div className={classes.formGrid}>
              <div className={classes.gridCol4}>
                <TextInput label="Action name" placeholder="Enter action name" value={name} onChange={(e) => setName(e.currentTarget.value)} required size="sm" />
              </div>
              <div className={classes.gridCol4}>
                <Select label="Trigger type" data={triggerData} value={selectedTriggerId} onChange={handleTriggerChange} placeholder="Select trigger" searchable required size="sm" />
              </div>
              <div className={classes.gridCol4}>
                <ActionTriggerFields
                  triggerId={trigger}
                  triggerLookups={triggerLookups}
                  dataTableId={dataTableId}
                  dataTableOptions={dataTablesOptions}
                  triggerConfig={triggerConfig}
                  onDataTableChange={setDataTableId}
                  onTriggerConfigChange={setTriggerConfig}
                  groupOptions={groupOptions}
                />
              </div>
              <div className={classes.gridCol12}>
                <ActionConfigBuilder
                  actionId={mode === 'edit' ? actionId : undefined}
                  recordDataTableId={recordTableIdForSchedule}
                  value={configObj}
                  onChange={handleConfigChange}
                  onTranslationsChange={handleTranslationsChange}
                  dataVariables={actionDataVariables}
                />
              </div>
            </div>
          </Stack>
        )}
      </ModalWrapper>

      <ArmLockDialog
        opened={saveFlow.dialog.phase === 'arm_lock'}
        assignedCount={saveFlow.dialog.assignedCount ?? 0}
        isLoading={saveFlow.dialog.isLoading}
        onConfirm={() => {
          void saveFlow.confirmArmLock().then((ok) => {
            if (ok) onClose();
          });
        }}
        onCancel={saveFlow.cancelSaveFlow}
      />
      <QueuedJobsDecisionDialog
        opened={saveFlow.dialog.phase === 'queued_jobs'}
        mode="save"
        queuedCount={saveFlow.dialog.queuedCount ?? 0}
        applyTextPossible={saveFlow.dialog.applyTextPossible ?? false}
        isLoading={saveFlow.dialog.isLoading}
        onChoose={(choice) => {
          void saveFlow.chooseQueuedJobs(choice).then((ok) => {
            if (ok) onClose();
          });
        }}
        onCancel={saveFlow.cancelSaveFlow}
      />
    </>
  );
}