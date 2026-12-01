/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useMemo, useState } from 'react';
import { Accordion, Card, Center, Group, Loader, Text } from '@mantine/core';
import { useDataTables, useRestoreDataTable } from '../../../../../hooks/useData';
import { isMarkedDeleted } from '../../../../../utils/deleted.utils';
import SingleDataTable from './SingleDataTable';
import { DeletedDataTablePanel } from './DeletedDataTablePanel';
import { EmptyState } from '../../../shared/common/EmptyState';
import { DeletedBadge, DELETED_ROW_STYLE } from '../../shared/deleted-items';
import type { IDataTableSummary } from '../../../../../types/responses/admin/data.types';

interface IDataTablesViewerProps {
  activeTableIds: number[]; // includes -1 for all
  selectedUserId: number; // -1 means all
  showDeletedRows: boolean;
  showDeletedTables: boolean;
  canDeleteTables: boolean;
  selectedLanguageId: number;
}

export function DataTablesViewer({
  activeTableIds,
  selectedUserId,
  showDeletedRows,
  showDeletedTables,
  canDeleteTables,
  selectedLanguageId,
}: IDataTablesViewerProps) {
  const { data: tablesResp, isLoading } = useDataTables(showDeletedTables);
  const restoreTable = useRestoreDataTable();
  const tables = useMemo(() => tablesResp?.dataTables || [], [tablesResp?.dataTables]);
  const [opened, setOpened] = useState<string[]>([]);

  const tableIdsKey = useMemo(
    () => tables.map(t => t.id).join(','),
    [tables]
  );

  // Prune `opened` when the active tables change. Render-phase update tracking
  // the previous inputs, replacing the previous effect (same convergence:
  // setState only runs while the tracked inputs differ).
  const [prevActiveTableIds, setPrevActiveTableIds] = useState(activeTableIds);
  const [prevTableIdsKey, setPrevTableIdsKey] = useState(tableIdsKey);
  if (prevActiveTableIds !== activeTableIds || prevTableIdsKey !== tableIdsKey) {
    setPrevActiveTableIds(activeTableIds);
    setPrevTableIdsKey(tableIdsKey);
    setOpened(prevOpened => {
      if (activeTableIds.length === 0) return [];
      if (activeTableIds.includes(-1)) {
        return prevOpened.filter(id => tables.some(t => String(t.id) === id));
      } else {
        const currentTableIds = new Set(activeTableIds.map(String));
        return prevOpened.filter(id => currentTableIds.has(id));
      }
    });
  }

  const selectedTables = useMemo(() => {
    if (!tables.length) return [] as IDataTableSummary[];
    if (!activeTableIds || activeTableIds.length === 0) return [];
    if (activeTableIds.includes(-1)) return tables;
    const set = new Set(activeTableIds);
    return tables.filter((t) => set.has(t.id));
  }, [tables, activeTableIds]);

  if (isLoading) {
    return (
      <Card>
        <Center py="xl">
          <Loader size="sm" />
        </Center>
      </Card>
    );
  }

  if (selectedTables.length === 0) {
    return (
      <Card withBorder shadow="sm" radius="md">
        {tables.length > 0 ? (
          <EmptyState
            title="No data tables selected"
            description='Pick one or more data tables above and click "Apply Filters".'
          />
        ) : (
          <EmptyState
            title="No data tables available"
            description=""
          />
        )}
      </Card>
    );
  }

  return (
    <Accordion multiple value={opened} onChange={setOpened}>
      {selectedTables.map((t) => {
        const displayName = t.displayName || t.name;
        const tableDeleted = isMarkedDeleted(t);
        return (
          <Accordion.Item key={t.id} value={String(t.id)} style={tableDeleted ? DELETED_ROW_STYLE : undefined}>
            <Accordion.Control>
              <Group gap="xs" wrap="nowrap">
                <span>{displayName}</span>
                {tableDeleted && <DeletedBadge deletedAt={t.deleted_at} />}
              </Group>
            </Accordion.Control>
            <Accordion.Panel>
              {opened.includes(String(t.id)) ? (
                tableDeleted ? (
                  <DeletedDataTablePanel
                    displayName={displayName}
                    deletedAt={t.deleted_at}
                    canRestore={canDeleteTables}
                    restoreLoading={restoreTable.isPending}
                    onRestore={() => restoreTable.mutate({ tableId: t.id, label: displayName })}
                  />
                ) : (
                  <SingleDataTable
                    formId={t.id}
                    tableName={t.name}
                    displayName={displayName}
                    locked={t.locked}
                    tableCrud={t.crud}
                    selectedUserId={selectedUserId}
                    showDeletedRows={showDeletedRows}
                    selectedLanguageId={selectedLanguageId}
                    canDeleteTables={canDeleteTables}
                  />
                )
              ) : (
                <Text c="dimmed" size="sm">Expand to load data…</Text>
              )}
            </Accordion.Panel>
          </Accordion.Item>
        );
      })}
    </Accordion>
  );
}
