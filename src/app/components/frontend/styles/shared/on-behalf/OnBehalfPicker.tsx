/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Button, Combobox, Group, Input, Loader, Text, useCombobox } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import type { IManagedUserItem } from '@selfhelp/shared';
import { useManagedUsers } from '../../../../../../hooks/useManagedUsers';
import { ON_BEHALF_MYSELF_VALUE, ON_BEHALF_TEXT } from './on-behalf.constants';
import type { IOnBehalfParticipant } from './OnBehalfWriteContext';

interface IOnBehalfPickerProps {
    participant: IOnBehalfParticipant | null;
    onParticipantChange: (next: IOnBehalfParticipant | null) => void;
    /** After a refusal the parent clears selection and sets this so the picker reopens. */
    forceOpen?: boolean;
    onForceOpenHandled?: () => void;
}

const DEFAULT_PAGE_SIZE = 20;

/**
 * Searchable participant picker for forms with "Allow entry on behalf" (C6). Lists only
 * what `GET /users/managed` returned; never filters or invents participants client-side.
 */
export function OnBehalfPicker({
    participant,
    onParticipantChange,
    forceOpen = false,
    onForceOpenHandled,
}: IOnBehalfPickerProps) {
    const combobox = useCombobox({
        onDropdownClose: () => combobox.resetSelectedOption(),
    });

    const [search, setSearch] = useState('');
    const [debouncedSearch] = useDebouncedValue(search, 300);
    const [page, setPage] = useState(1);
    const [accumulated, setAccumulated] = useState<IManagedUserItem[]>([]);
    const [total, setTotal] = useState(0);

    const query = useManagedUsers(
        { search: debouncedSearch || undefined, page, page_size: DEFAULT_PAGE_SIZE },
        { enabled: true },
    );

    const handleSearchChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setSearch(event.currentTarget.value);
        setPage(1);
        setAccumulated([]);
    }, []);

    useEffect(() => {
        const data = query.data;
        if (!data) {
            return;
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect -- merge React Query pages into the combobox options.
        setTotal((current) => (current === data.total ? current : data.total));
        setAccumulated((prev) => {
            if (page === 1) {
                if (prev.length === data.items.length && prev.every((row, index) => row.id === data.items[index]?.id)) {
                    return prev;
                }
                return [...data.items];
            }
            const seen = new Set(prev.map((item) => item.id));
            let added = false;
            const merged = [...prev];
            for (const item of data.items) {
                if (!seen.has(item.id)) {
                    merged.push(item);
                    added = true;
                }
            }
            return added ? merged : prev;
        });
    }, [query.data, page]);

    useEffect(() => {
        if (forceOpen) {
            combobox.openDropdown();
            onForceOpenHandled?.();
        }
    }, [forceOpen, combobox, onForceOpenHandled]);

    const options = useMemo(() => {
        const rows: { value: string; label: string; disabled?: boolean }[] = [
            { value: ON_BEHALF_MYSELF_VALUE, label: ON_BEHALF_TEXT.myself },
        ];
        for (const item of accumulated) {
            rows.push({ value: String(item.id), label: item.label });
        }
        return rows;
    }, [accumulated]);

    const selectedValue = participant === null ? ON_BEHALF_MYSELF_VALUE : String(participant.userId);

    const displayLabel = useMemo(() => {
        if (participant === null) {
            return ON_BEHALF_TEXT.myself;
        }
        return participant.label;
    }, [participant]);

    const shownCount = accumulated.length;
    const hasMore = shownCount < total;

    const handleOptionSubmit = useCallback(
        (value: string) => {
            combobox.closeDropdown();
            setSearch('');
            if (value === ON_BEHALF_MYSELF_VALUE) {
                onParticipantChange(null);
                return;
            }
            const id = Number(value);
            const item = accumulated.find((row) => row.id === id);
            if (item !== undefined) {
                onParticipantChange({ userId: item.id, label: item.label });
            }
        },
        [accumulated, combobox, onParticipantChange],
    );

    const loadMore = useCallback(() => {
        if (!hasMore || query.isFetching) {
            return;
        }
        setPage((current) => current + 1);
    }, [hasMore, query.isFetching]);

    return (
        <div data-testid="on-behalf-picker">
            {participant !== null && (
                <Text fw={600} mb="xs" data-testid="on-behalf-saving-for">
                    {ON_BEHALF_TEXT.savingFor(participant.label)}
                </Text>
            )}
            <Combobox store={combobox} onOptionSubmit={handleOptionSubmit} withinPortal>
                <Combobox.Target>
                    <Input.Wrapper label={ON_BEHALF_TEXT.label}>
                        <Input
                            component="button"
                            type="button"
                            pointer
                            rightSection={query.isFetching && page === 1 ? <Loader size="xs" /> : <Combobox.Chevron />}
                            onClick={() => combobox.toggleDropdown()}
                            aria-haspopup="listbox"
                            aria-expanded={combobox.dropdownOpened}
                            data-testid="on-behalf-trigger"
                        >
                            {displayLabel}
                        </Input>
                    </Input.Wrapper>
                </Combobox.Target>

                <Combobox.Dropdown>
                    <Combobox.Search
                        value={search}
                        onChange={handleSearchChange}
                        aria-label={`${ON_BEHALF_TEXT.label} search`}
                    />
                    <Text size="xs" c="dimmed" px="sm" py={4} aria-live="polite">
                        {query.isLoading && page === 1
                            ? 'Loading…'
                            : total === 0
                              ? ON_BEHALF_TEXT.empty
                              : ON_BEHALF_TEXT.resultCount(shownCount, total)}
                    </Text>
                    <Combobox.Options mah={240} style={{ overflowY: 'auto' }}>
                        {options.map((option) => (
                            <Combobox.Option
                                value={option.value}
                                key={option.value}
                                active={selectedValue === option.value}
                            >
                                {option.label}
                            </Combobox.Option>
                        ))}
                    </Combobox.Options>
                    {hasMore && (
                        <Group justify="center" p="xs">
                            <Button
                                size="compact-xs"
                                variant="light"
                                loading={query.isFetching && page > 1}
                                onClick={loadMore}
                                data-testid="on-behalf-load-more"
                            >
                                {ON_BEHALF_TEXT.loadMore}
                            </Button>
                        </Group>
                    )}
                </Combobox.Dropdown>
            </Combobox>
        </div>
    );
}