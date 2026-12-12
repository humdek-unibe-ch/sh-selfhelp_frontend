/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { createPortal } from 'react-dom';
import { describeDrop } from './assets-dnd';
import { useAssetTree } from './assets-tree.context';
import styles from './assets-tree.module.css';

/** The line at the bottom of the screen that says what a drop would do right now. */
export function DragStatusBar() {
  const tree = useAssetTree();
  const { drag, targetFolderId } = tree.dragState;
  if (!drag) return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className={`${styles.status} ${targetFolderId !== undefined ? styles.statusReady : ''}`}
    >
      {describeDrop(tree.dragState, tree.folders)}
    </div>,
    document.body,
  );
}
