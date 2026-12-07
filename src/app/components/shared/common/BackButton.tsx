/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import Link from 'next/link';
import { Button } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';

export interface IBackButtonProps {
  /** Where it leads, named as the list it returns to: "All users", "All apps". */
  label: string;
  /** A page to go back to; or `onClick` for a back step inside the same screen. */
  href?: string;
  onClick?: () => void;
}

/** The one back control of the admin: sits left of the page title, as on the CMS app and survey screens. */
export function BackButton({ label, href, onClick }: IBackButtonProps) {
  const common = {
    variant: 'subtle' as const,
    leftSection: <IconArrowLeft size="1rem" aria-hidden />,
    flex: 'none',
  };
  if (href !== undefined) {
    return (
      <Button component={Link} href={href} {...common}>
        {label}
      </Button>
    );
  }
  return (
    <Button type="button" onClick={onClick} {...common}>
      {label}
    </Button>
  );
}
