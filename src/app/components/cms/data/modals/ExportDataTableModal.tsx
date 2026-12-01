/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { SegmentedControl, Stack, Switch, Text } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import type { IDataExportTableParams, TDataExportFormat } from '../../../../../types/responses/admin/data.types';

interface IExportDataTableModalProps {
  opened: boolean;
  onClose: () => void;
  displayName: string;
  baseParams: Omit<IDataExportTableParams, 'format' | 'include_test' | 'include_excluded'>;
  loading?: boolean;
  onExport: (params: IDataExportTableParams) => Promise<void> | void;
}

export function ExportDataTableModal({
  opened,
  onClose,
  displayName,
  baseParams,
  loading = false,
  onExport,
}: IExportDataTableModalProps) {
  const [format, setFormat] = useState<TDataExportFormat>('csv');
  const [includeTest, setIncludeTest] = useState(false);
  const [includeExcluded, setIncludeExcluded] = useState(false);

  const handleExport = async () => {
    await onExport({
      ...baseParams,
      format,
      include_test: includeTest || undefined,
      include_excluded: includeExcluded || undefined,
    });
    onClose();
  };

  return (
    <ModalWrapper
      opened={opened}
      onClose={onClose}
      title={`Export ${displayName}`}
      onSave={handleExport}
      saveLabel="Download"
      onCancel={onClose}
      isLoading={loading}
    >
      <Stack>
        <Text size="sm" c="dimmed">
          Choose a format. Test participants and excluded records are left out unless you include them below.
        </Text>
        <Switch
          label="Include test participants"
          checked={includeTest}
          onChange={(event) => setIncludeTest(event.currentTarget.checked)}
        />
        <Switch
          label="Include excluded records"
          checked={includeExcluded}
          onChange={(event) => setIncludeExcluded(event.currentTarget.checked)}
        />
        <SegmentedControl
          value={format}
          onChange={(value) => setFormat(value as TDataExportFormat)}
          data={[
            { label: 'CSV', value: 'csv' },
            { label: 'Excel', value: 'xlsx' },
            { label: 'JSON', value: 'json' },
          ]}
        />
      </Stack>
    </ModalWrapper>
  );
}