/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The restore of a marked-deleted item (contract C3), one mutation shape for every kind: a page, an
 * asset, a folder, a group, a role, a data table or column, a CMS app, an action.
 *
 * Nothing was removed when the item was deleted, so a restore is one POST. The server refuses with
 * `409 name_taken` when a live item took the name meanwhile; the toast then says so with the name
 * the server sent, and the list stays as it is.
 *
 * @module hooks/mutations/useRestoreMutation
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { describeApiError } from '../../utils/api-error-texts';

interface IRestoreMutationOptions<TVariables> {
    /** Names the kind in the toasts, capitalised: "Group", "Data table". */
    kindLabel: string;
    /** Calls the restore route of the kind. */
    restore: (variables: TVariables) => Promise<unknown>;
    /** Query roots to refresh after a restore: the lists of the kind and what reads them. */
    invalidate: ReadonlyArray<readonly unknown[]>;
    /** Names the restored item in the success toast (its name or keyword). */
    itemLabel?: (variables: TVariables) => string | undefined;
}

export function useRestoreMutation<TVariables>({
    kindLabel,
    restore,
    invalidate,
    itemLabel,
}: IRestoreMutationOptions<TVariables>) {
    const queryClient = useQueryClient();
    // "Data table" reads "data table" inside a sentence; an acronym ("CMS app") stays as written.
    const kind = /^[A-Z]{2,}/.test(kindLabel) ? kindLabel : kindLabel.charAt(0).toLowerCase() + kindLabel.slice(1);

    return useMutation({
        mutationFn: restore,
        onSuccess: (_data, variables) => {
            for (const queryKey of invalidate) {
                void queryClient.invalidateQueries({ queryKey });
            }
            const label = itemLabel?.(variables);
            notifications.show({
                title: `${kindLabel} restored`,
                message: label ? `"${label}" is back in the list.` : `The ${kind} is back in the list.`,
                color: 'green',
            });
        },
        onError: (error: unknown) => {
            notifications.show({
                title: `Could not restore the ${kind}`,
                message: describeApiError(error, `The ${kind} could not be restored.`),
                color: 'red',
            });
        },
    });
}
