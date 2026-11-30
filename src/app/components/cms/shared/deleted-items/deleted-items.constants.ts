/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { CSSProperties } from 'react';

/**
 * What a delete dialog says about the item (contract C3, rule 5.6c): nothing is removed. The item
 * leaves the lists and does nothing any more; a holder of the delete right brings it back from the
 * list with "Show deleted".
 */
export const CAN_BE_RESTORED_TEXT =
    'It is only marked as deleted, not removed: it leaves the lists and does nothing any more, and it can be restored later with "Show deleted".';

/** The look of a marked-deleted row: muted, so the live rows stay the focus. */
export const DELETED_ROW_STYLE: CSSProperties = { opacity: 0.65 };
