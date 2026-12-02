/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useMemo, useState } from 'react';
import { MultiSelect, SegmentedControl, Stack, Switch, Text } from '@mantine/core';
import { ModalWrapper } from '../../../shared/common/CustomModal/CustomModal';
import { useExportTablesZip } from '../../../../../hooks/useData';
import type { IDataTableSummary, TDataExportFormat } from '../../../../../types/responses/admin/data.types';

interface IBulkExportModalProps {
  open: boolean;
  onClose: () => void;
  tables: IDataTableSummary[];
}

export function BulkExportModal({ open, onClose, tables }: IBulkExportModalProps) {
  const exportZip = useExportTablesZip();
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [format, setFormat] = useState<TDataExportFormat>('csv');
  const [includeTest, setIncludeTest] = useState(false);
  const [includeExcluded, setIncludeExcluded] = useState(false);

  const tableOptions = useMemo(
    () => tables.map((t) => ({ value: t.name, label: t.displayName || t.name })),
    [tables]
  );

  const handleExport = async () => {
    if (selectedNames.length === 0) return;
    await exportZip.mutateAsync({
      table_names: selectedNames,
      format,
      include_test: includeTest || undefined,
      include_excluded: includeExcluded || undefined,
    });
    setSelectedNames([]);
    onClose();
  };

  return (
    <ModalWrapper
      opened={open}
      onClose={onClose}
      title="Export data tables"
      onSave={handleExport}
      saveLabel="Export ZIP"
      onCancel={onClose}
      isLoading={exportZip.isPending}
      disabled={selectedNames.length === 0}
    >
      <Stack>
        <Text size="sm" c="dimmed">
          Select one or more data tables to export. The result is a single ZIP archive
          containing one {format === 'xlsx' ? 'Excel' : format.toUpperCase()} file per table.
        </Text>
        <MultiSelect
          label="Data tables"
          placeholder="Pick tables to export"
          data={tableOptions}
          value={selectedNames}
          onChange={setSelectedNames}
          searchable
          clearable
        />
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
          onChange={(v) => setFormat(v as TDataExportFormat)}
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
