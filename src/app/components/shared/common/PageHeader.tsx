/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { Group, Text, Title, Badge, Skeleton, Stack } from '@mantine/core';
import { type ReactNode } from 'react';
import { BackButton, type IBackButtonProps } from './BackButton';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Item count pilled next to the title. Shown even when 0; omit for no badge. */
  badge?: number;
  /** The count is still loading: a placeholder pill stands in for it, so the header never claims 0 before the
   *  data has arrived. Pass the query's loading flag together with `badge={data?.total}`. */
  badgeLoading?: boolean;
  /** Names what `badge` counts for screen readers, e.g. "groups" reads as
   *  "248 groups". Defaults to the title. */
  badgeAriaLabel?: string;
  /** A back step shown left of the title, for screens opened from a list. */
  back?: IBackButtonProps;
  children?: ReactNode;
}

/**
 * The header of an admin screen: the title row (back step, title, count) with the screen's actions on the same
 * row, and the subtitle on its own line below, so a long subtitle never pushes the actions onto a second row.
 * On a narrow screen the actions wrap under the title.
 */
export function PageHeader({
  title,
  subtitle,
  badge,
  badgeLoading = false,
  badgeAriaLabel,
  back,
  children
}: PageHeaderProps) {
  return (
    <Stack gap={4}>
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <Group gap={8} align="center">
          {back && <BackButton {...back} />}
          {/* The screen's main heading; kept at the h2 visual size. */}
          <Title order={1} size="h2">{title}</Title>
          {badge !== undefined && !badgeLoading ? (
            <Badge
              variant="light"
              color="blue"
              size="lg"
              radius="xl"
              aria-label={`${badge} ${badgeAriaLabel ?? title}`}
            >
              {badge}
            </Badge>
          ) : badgeLoading ? (
            <Skeleton height={26} width={40} radius="xl" aria-hidden="true" data-testid="page-header-badge-loading" />
          ) : null}
        </Group>

        {children && (
          <Group gap="sm" align="center">
            {children}
          </Group>
        )}
      </Group>
      {subtitle && (
        <Text size="sm" c="dimmed">
          {subtitle}
        </Text>
      )}
    </Stack>
  );
}
