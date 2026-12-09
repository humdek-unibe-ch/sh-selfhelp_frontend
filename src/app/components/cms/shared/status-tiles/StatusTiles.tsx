/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Alert, Card, Group, SimpleGrid, Skeleton, Stack, Text, ThemeIcon, type SimpleGridProps } from '@mantine/core';
import { IconAlertTriangle, IconDots, type IconProps } from '@tabler/icons-react';
import type { ComponentType } from 'react';
import classes from './StatusTiles.module.css';

export interface IStatusTile {
  /** The value the list's Status filter uses; undefined for the total tile (all statuses). */
  key: string | undefined;
  label: string;
  count?: number;
  color: string;
  icon: ComponentType<IconProps>;
}

interface IStatusTilesProps {
  /** Plural noun, e.g. "users", for the messages. */
  noun: string;
  /** The total tile first, then one tile per status. */
  tiles: IStatusTile[];
  isLoading: boolean;
  /** Tiles then show "—", never 0: a confident zero reads as "you have none". */
  isError?: boolean;
  /** The applied status filter (undefined = all); its tile is outlined. */
  activeKey: string | undefined;
  cols: SimpleGridProps['cols'];
}

/**
 * The count tiles above a list. Read-only: they count everything the person can see, not the filtered list, and
 * filtering stays with the filter card and Apply Filters. The outlined tile is the status the list shows now. When
 * the named statuses do not cover the total, an "Other" tile holds the rest, so the numbers always add up.
 */
export function StatusTiles({ noun, tiles, isLoading, isError = false, activeKey, cols }: IStatusTilesProps) {
  const [total, ...statuses] = tiles;
  const other =
    total?.count !== undefined && statuses.every((tile) => tile.count !== undefined)
      ? total.count - statuses.reduce((sum, tile) => sum + (tile.count ?? 0), 0)
      : 0;

  const body = (tile: Pick<IStatusTile, 'label' | 'count' | 'color' | 'icon'>) => (
    <Group gap="sm" wrap="nowrap">
      <ThemeIcon variant="light" color={tile.color} size={38} radius="md">
        <tile.icon size={20} />
      </ThemeIcon>
      <div className={classes.tileText}>
        {isLoading ? (
          <Skeleton height={24} width={56} mb={6} />
        ) : (
          <Text fz={24} fw={700} lh={1.1}>
            {isError || tile.count === undefined ? '—' : tile.count}
          </Text>
        )}
        <Text size="sm" c="dimmed" truncate>
          {tile.label}
        </Text>
      </div>
    </Group>
  );

  return (
    <Stack gap="xs">
      {isError && (
        <Alert color="orange" icon={<IconAlertTriangle size={16} />} py="xs">
          Could not load the {noun} counts. The numbers below are unavailable; the table itself is unaffected.
        </Alert>
      )}

      <SimpleGrid cols={cols} spacing="md">
        {tiles.map((tile) => {
          const isActive = activeKey === tile.key;
          return (
            <Card key={tile.key ?? 'all'} withBorder p="md" className={classes.tile} data-active={isActive || undefined}>
              {body(tile)}
            </Card>
          );
        })}
        {!isLoading && !isError && other > 0 && (
          <Card withBorder p="md" className={classes.tile}>
            {body({ label: 'Other', count: other, color: 'gray', icon: IconDots })}
          </Card>
        )}
      </SimpleGrid>

      <Text size="xs" c="dimmed">
        Across all {noun} you can see, not affected by the filters below.
      </Text>
    </Stack>
  );
}
