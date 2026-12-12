/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { useRef, useState } from 'react';
import { Table, Text, ActionIcon, Group, Tooltip, Badge, Checkbox, Anchor, Center } from '@mantine/core';
import { IconTrash, IconDownload, IconEye, IconPencil, IconFolder, IconGripVertical, IconHistory } from '@tabler/icons-react';
import type { IAsset } from '../../../../../api/admin/asset.api';
import { getAssetUrl } from '../../../../../utils/asset-url.utils';
import { isMarkedDeleted } from '../../../../../utils/deleted.utils';
import { adminTableClasses as tableStyles } from '../../shared/admin-table';
import { DeletedBadge, DELETED_ROW_STYLE, RestoreActionIcon } from '../../shared/deleted-items';
import { RevisionHistoryModal } from '../../../shared/history';
import { usePublicLanguages } from '../../../../../hooks/useLanguages';
import { assetAlt, assetLabel, getAssetTypeInfo, isImageAsset } from '../assets.utils';
import { AssetThumbnail } from './AssetThumbnail';
import { assetDragData, useAssetDraggable, useAssetDropTarget } from './assets-dnd';
import { contentIsInside, dropRowClass, isBeingDragged, useAssetTree } from './assets-tree.context';
import dndStyles from './assets-tree.module.css';

/**
 * Horizontal step of one folder level; the width a folder's chevron takes (22 px button + `xs` gap), so
 * rows below a folder start where its grip does; and the slot for a thumbnail or icon, so names line up.
 */
export const TREE_INDENT = 24;
export const CHEVRON_WIDTH = 32;
export const ICON_SLOT = 40;

/** Who can see an asset: one badge per group; no groups = public. */
function AccessBadges({ asset }: { asset: IAsset }) {
  if (asset.groups.length === 0) {
    return <Badge variant="light" color="orange" size="sm">Public</Badge>;
  }

  return (
    <Group gap={4}>
      {asset.groups.map((group) => (
        <Badge key={group.id} variant="light" color="blue" size="sm">{group.name}</Badge>
      ))}
    </Group>
  );
}

interface IAssetRowProps {
  asset: IAsset;
  /** How many folders deep the row is (0 = top level); null in flat search results. */
  depth: number | null;
  /** In search results: the folder the asset lives in, as a link that shows it in the tree. */
  folderLink?: { label: string; onShow: () => void };
}

/** One asset in the tree or in the search results. */
export function AssetRow({ asset, depth, folderLink }: IAssetRowProps) {
  const tree = useAssetTree();
  const { permissions } = tree;
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const { defaultLanguage } = usePublicLanguages();

  const marked = isMarkedDeleted(asset);

  const canDrag = tree.dragEnabled && asset.can_update && !marked;
  useAssetDraggable(rowRef, handleRef, () => {
    // Dragging a selected row drags the whole selection; any other row drags itself.
    const selection = tree.selectedRef.current;
    const dragged = selection.has(asset.id) ? Array.from(selection.values()) : [asset];
    if (!dragged.every((item) => item.can_update) || dragged.some((item) => isMarkedDeleted(item))) return null;
    const label = dragged.length === 1 ? assetLabel(dragged[0]) : `${dragged.length} assets`;
    return assetDragData(dragged.map((item) => item.id), dragged.map((item) => item.folder_id), label);
  }, canDrag);

  const dropTargetEnabled = tree.dragEnabled && depth !== null && !marked;
  useAssetDropTarget(rowRef, asset.folder_id, tree.folders, dropTargetEnabled);
  const inside = contentIsInside(tree, asset.folder_id) && depth !== null;

  // `url` is the access-checked delivery route, the only fetchable source.
  const deliveryUrl = getAssetUrl(asset.url);
  const typeInfo = getAssetTypeInfo(asset);
  const label = assetLabel(asset);
  const alt = assetAlt(asset, defaultLanguage?.id);

  return (
    <>
    <Table.Tr
      ref={rowRef}
      className={`${tree.onAssetSelect ? 'cursor-pointer' : 'cursor-default'} ${dropRowClass(inside ? 'content-inside' : null, isBeingDragged(tree, 'asset', asset.id))}`}
      onClick={() => tree.onAssetSelect?.(asset)}
      style={marked ? DELETED_ROW_STYLE : undefined}
    >
      <Table.Td className={tableStyles.tableCell} onClick={(e) => e.stopPropagation()}>
        {!marked ? (
          <Checkbox
            aria-label={`Select ${label}`}
            checked={tree.selected.has(asset.id)}
            onChange={() => tree.toggleSelected(asset)}
          />
        ) : null}
      </Table.Td>
      <Table.Td className={tableStyles.tableCell}>
        <Group gap="sm" wrap="nowrap" style={{ paddingLeft: depth === null ? 0 : depth * TREE_INDENT + CHEVRON_WIDTH }}>
          {/* The whole name block is the grab area, not only the grip. */}
          <Group ref={handleRef} gap="sm" wrap="nowrap" className={canDrag ? dndStyles.grab : undefined} style={{ minWidth: 0, flex: 1 }}>
          {canDrag ? (
            <span aria-hidden style={{ display: 'flex', color: 'var(--mantine-color-dimmed)' }}>
              <IconGripVertical size={16} />
            </span>
          ) : null}
          {isImageAsset(asset) ? (
            <AssetThumbnail src={deliveryUrl} alt={alt || label} canView={asset.can_view} />
          ) : (
            <Center w={ICON_SLOT} style={{ flexShrink: 0, color: `var(--mantine-color-${typeInfo.color}-6)` }} aria-hidden>
              {typeInfo.icon}
            </Center>
          )}
          <div style={{ minWidth: 0 }}>
            <Group gap="xs" wrap="nowrap">
              <Text size="sm" fw={500} truncate>{label}</Text>
              {marked && asset.deleted_at ? <DeletedBadge deletedAt={asset.deleted_at} /> : null}
            </Group>
            {label !== asset.uuid && (
              <Text size="xs" c="dimmed" ff="monospace" truncate>{asset.uuid}</Text>
            )}
            {alt && (
              <Text size="xs" c="dimmed" truncate>Alt: {alt}</Text>
            )}
            {folderLink && (
              <Anchor
                component="button"
                type="button"
                size="xs"
                onClick={(e) => {
                  e.stopPropagation();
                  folderLink.onShow();
                }}
              >
                <Group gap={4} wrap="nowrap">
                  <IconFolder size={12} aria-hidden />
                  {folderLink.label}
                </Group>
              </Anchor>
            )}
          </div>
          </Group>
        </Group>
      </Table.Td>
      <Table.Td className={tableStyles.tableCell}>
        <Group gap="xs" wrap="nowrap">
          <div style={{ color: `var(--mantine-color-${typeInfo.color}-6)`, display: 'flex' }} aria-hidden>
            {typeInfo.icon}
          </div>
          <Text size="sm" c="dimmed">{typeInfo.label}</Text>
        </Group>
      </Table.Td>
      <Table.Td className={tableStyles.tableCell}>
        <AccessBadges asset={asset} />
      </Table.Td>
      <Table.Td className={tableStyles.tableCell}>
        <Group gap={2} wrap="nowrap" className={tableStyles.actionsCell}>
          {/* A manager who is in none of the asset's groups may not open the file:
              the delivery URL would answer 403, so the links are not offered. */}
          {asset.can_view && (
            <>
              <Tooltip label="View">
                <ActionIcon
                  variant="subtle"
                  color="blue"
                  component="a"
                  href={deliveryUrl}
                  target="_blank"
                  aria-label={`View ${label}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <IconEye size={16} />
                </ActionIcon>
              </Tooltip>
              {/* `download` without a value: the server names the file (`<name>-<id>.<ext>`),
                  the tooltip shows that name. */}
              <Tooltip label={asset.file_name ?? 'Download'}>
                <ActionIcon
                  variant="subtle"
                  color="green"
                  component="a"
                  href={deliveryUrl}
                  download
                  aria-label={`Download ${label}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <IconDownload size={16} />
                </ActionIcon>
              </Tooltip>
            </>
          )}
          {permissions.canRead && !marked && (
            <Tooltip label="History">
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`History of ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setHistoryOpen(true);
                }}
              >
                <IconHistory size={16} />
              </ActionIcon>
            </Tooltip>
          )}
          {!marked && permissions.canUpdate && asset.can_update && (
            <Tooltip label="Edit">
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={`Edit ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  tree.onEditAsset(asset);
                }}
              >
                <IconPencil size={16} />
              </ActionIcon>
            </Tooltip>
          )}
          {marked && permissions.canDelete && asset.can_delete !== false ? (
            <RestoreActionIcon
              itemLabel={label}
              loading={tree.restoringAssetId === asset.id}
              onRestore={() => tree.onRestoreAsset(asset)}
            />
          ) : null}
          {!marked && permissions.canDelete && asset.can_delete && (
            <Tooltip label="Delete">
              <ActionIcon
                variant="subtle"
                color="red"
                aria-label={`Delete ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  tree.onDeleteAsset(asset);
                }}
                loading={tree.deletingAssetId === asset.id}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
      </Table.Td>
    </Table.Tr>
    <RevisionHistoryModal
      opened={historyOpen}
      onClose={() => setHistoryOpen(false)}
      kind="asset"
      itemId={asset.id}
      title={`History · asset ${label}`}
    />
    </>
  );
}