/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

/**
 * The body of the page version comparison, for a researcher: a few plain
 * sentences first, then the page settings, the texts once per language and
 * the changed sections in page order. A line diff of the two stored page
 * structures is folded away under "Technical details (JSON)". The diff itself
 * is `compareVersionStructures` in `pageVersionChanges.ts`.
 */

import { useMemo, useState, type CSSProperties, type ReactElement } from 'react';
import { Accordion, Alert, Badge, Box, Button, Card, Divider, Group, List, ScrollArea, SimpleGrid, Stack, Text, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { getStyleVisual } from '../../../../../utils/style-visuals';
import { diffLines, foldUnchanged, jsonLines } from './jsonLineDiff';
import {
    type IDisplayValue,
    type IFieldChange,
    type ILanguageTexts,
    type IPageVersionChanges,
    type ISectionChange,
    type ITextChange,
} from './pageVersionChanges';

interface IPageVersionComparisonProps {
    changes: IPageVersionChanges;
    /** Plain sentences from `summarizePageChanges`, and how many more changes they leave out. */
    summary: { sentences: string[]; more: number };
    olderJson: unknown;
    newerJson: unknown;
    /** Height the list may take before it scrolls; the dialog around it does not scroll (rule 12.1). */
    maxHeight?: string;
}

// One colour per kind of change; the word is always shown too.
const KIND_BADGE = {
    added: { color: 'green', label: 'Added' },
    removed: { color: 'red', label: 'Removed' },
    changed: { color: 'blue', label: 'Changed' },
    moved: { color: 'gray', label: 'Moved' },
} as const;

function KindBadge({ kind }: { kind: keyof typeof KIND_BADGE }): ReactElement {
    return <Badge color={KIND_BADGE[kind].color} variant="light">{KIND_BADGE[kind].label}</Badge>;
}

const plural = (n: number, word: string): string => `${n} ${n === 1 ? word : `${word}s`}`;

// How much a big comparison shows before "Show more": groups up to this size start open,
// a section shows this many setting changes, a language this many places.
export const OPEN_GROUP_UP_TO = 6;
export const FIELD_ROWS_SHOWN = 4;
export const TEXT_PLACES_SHOWN = 8;

const SECTION_GROUPS = [
    { key: 'changed', badge: 'changed', test: (s: ISectionChange) => s.status === 'changed' || s.status === 'unchanged' },
    { key: 'added', badge: 'added', test: (s: ISectionChange) => s.status === 'added' },
    { key: 'removed', badge: 'removed', test: (s: ISectionChange) => s.status === 'removed' },
] as const;

export function PageVersionComparison({ changes, summary, olderJson, newerJson, maxHeight = 'calc(100dvh - 22rem)' }: IPageVersionComparisonProps): ReactElement {
    return (
        <ScrollArea.Autosize mah={maxHeight} type="auto" offsetScrollbars>
            <Stack gap="md">
                {!changes.hasChanges ? (
                    <Alert color="gray" title="These two versions are the same." />
                ) : (
                    <>
                        <Card withBorder p="sm">
                            <Stack gap={4}>
                                <Text fw={600}>What changed</Text>
                                <List size="sm" spacing={2}>
                                    {summary.sentences.map((sentence) => <List.Item key={sentence}>{sentence}</List.Item>)}
                                </List>
                                {summary.more > 0 && (
                                    <Text size="sm" c="dimmed">{`and ${plural(summary.more, 'more change')}, listed below.`}</Text>
                                )}
                            </Stack>
                        </Card>
                        {(changes.page.length > 0 || changes.notes.length > 0) && (
                            <Card withBorder p="sm">
                                <Stack gap="xs">
                                    <Text fw={600}>Page settings</Text>
                                    {changes.notes.map((note) => <Text key={note} size="sm">{note}</Text>)}
                                    <FieldChanges changes={changes.page} />
                                </Stack>
                            </Card>
                        )}
                        {changes.languages.length > 0 && <TextsCard languages={changes.languages} />}
                        {changes.sections.length > 0 && <SectionsCard sections={changes.sections} />}
                    </>
                )}
                <TechnicalDetails older={olderJson} newer={newerJson} />
            </Stack>
        </ScrollArea.Autosize>
    );
}

/** The changed sections in three groups, each in page order; a big group starts folded. */
function SectionsCard({ sections }: { sections: ISectionChange[] }): ReactElement {
    const groups = SECTION_GROUPS.map((group) => ({ ...group, sections: sections.filter(group.test) })).filter((group) => group.sections.length > 0);
    const [opened, setOpened] = useState<string[]>(() => groups.filter((group) => group.sections.length <= OPEN_GROUP_UP_TO).map((group) => group.key));
    return (
        <Card withBorder p="sm">
            <Stack gap="xs">
                <Text fw={600}>Sections</Text>
                <Accordion multiple variant="contained" chevronPosition="left" value={opened} onChange={setOpened}>
                    {groups.map((group) => (
                        <Accordion.Item key={group.key} value={group.key}>
                            <Accordion.Control>
                                <Group gap="xs">
                                    <KindBadge kind={group.badge} />
                                    <Text fw={500} size="sm">{plural(group.sections.length, 'section')}</Text>
                                </Group>
                            </Accordion.Control>
                            <Accordion.Panel>
                                {/* Rendered only when open, so a big group costs nothing until it is looked at. */}
                                {opened.includes(group.key) && (
                                    <Stack gap="xs">
                                        {group.sections.map((section) => <SectionCard key={`${section.status}-${section.key}`} section={section} />)}
                                    </Stack>
                                )}
                            </Accordion.Panel>
                        </Accordion.Item>
                    ))}
                </Accordion>
            </Stack>
        </Card>
    );
}

function SectionCard({ section }: { section: ISectionChange }): ReactElement {
    const StyleIcon = getStyleVisual(section.styleName, section.canHaveChildren).icon;
    return (
        <Card withBorder p="sm">
            <Stack gap="xs">
                <div>
                    {section.path.length > 0 && <Text size="xs" c="dimmed">{`${section.path.join(' › ')} ›`}</Text>}
                    <Group gap="xs">
                        <StyleIcon size={16} aria-hidden />
                        <Text fw={600}>{section.heading}</Text>
                        {section.status !== 'unchanged' && <KindBadge kind={section.status} />}
                        {section.moved && <KindBadge kind="moved" />}
                        {section.nestedCount > 0 && (
                            <Text size="sm" c="dimmed">{`with ${plural(section.nestedCount, 'section')} inside`}</Text>
                        )}
                    </Group>
                </div>
                {section.moved && <Text size="sm">{section.moved}</Text>}
                {section.notes.map((note) => <Text key={note} size="sm">{note}</Text>)}
                <FieldChanges changes={section.changes} />
            </Stack>
        </Card>
    );
}

const WRAP: CSSProperties = { overflowWrap: 'anywhere', whiteSpace: 'pre-line' };

/** "Show 5 more changes" under a long list. */
function ShowMore({ hidden, word, onClick }: { hidden: number; word: string; onClick: () => void }): ReactElement {
    return (
        <Button variant="subtle" size="compact-xs" onClick={onClick} style={{ alignSelf: 'flex-start' }}>
            {`Show ${hidden} more ${hidden === 1 ? word : `${word}s`}`}
        </Button>
    );
}

/** Before and After side by side: the old value dimmed and struck through, the new one as it is. */
function FieldChanges({ changes }: { changes: IFieldChange[] }): ReactElement | null {
    const [showAll, setShowAll] = useState(false);
    if (changes.length === 0) return null;
    // Folding a single row would save nothing.
    const shown = showAll || changes.length <= FIELD_ROWS_SHOWN + 1 ? changes : changes.slice(0, FIELD_ROWS_SHOWN);
    return (
        <Stack gap="xs">
            {shown.map((change) => (
                <div key={change.field}>
                    <Text size="sm" fw={500}>{change.label}</Text>
                    <SimpleGrid cols={2} spacing="xs">
                        <div>
                            <Text size="xs" c="dimmed">Before</Text>
                            <Value value={change.oldValue} old />
                        </div>
                        <div>
                            <Text size="xs" c="dimmed">After</Text>
                            <Value value={change.newValue} />
                        </div>
                    </SimpleGrid>
                </div>
            ))}
            {shown.length < changes.length && <ShowMore hidden={changes.length - shown.length} word="change" onClick={() => setShowAll(true)} />}
        </Stack>
    );
}

function Value({ value, old = false, caption }: { value: IDisplayValue; old?: boolean; caption?: string }): ReactElement {
    if (value.kind === 'empty') {
        return <Text size="sm" c="dimmed" fs="italic">{caption && <VisuallyHidden>{`${caption}: `}</VisuallyHidden>}{value.text}</Text>;
    }
    return (
        <Text
            size={value.kind === 'code' ? 'xs' : 'sm'}
            ff={value.kind === 'code' ? 'monospace' : undefined}
            c={old ? 'dimmed' : undefined}
            td={old ? 'line-through' : undefined}
            style={WRAP}
        >
            {caption && <VisuallyHidden>{`${caption}: `}</VisuallyHidden>}
            {value.text}
        </Text>
    );
}

/** The header of one language: a badge per kind of change, the language, and the counts. */
function LanguageHeader({ language }: { language: ILanguageTexts }): ReactElement {
    const kinds = (['added', 'changed', 'removed'] as const).filter((kind) => language[kind] > 0);
    const [onlyKind] = kinds;
    return (
        <Group gap="xs" wrap="wrap">
            {kinds.map((kind) => <KindBadge key={kind} kind={kind} />)}
            <Text fw={500} size="sm">{language.languageName}</Text>
            {kinds.length === 1 && onlyKind ? (
                <Badge color="gray" variant="light" tt="none">{plural(language[onlyKind], 'text')}</Badge>
            ) : kinds.map((kind) => (
                <Badge key={kind} color="gray" variant="light" tt="none">{`${language[kind]} ${kind}`}</Badge>
            ))}
        </Group>
    );
}

interface ITextPlace {
    place: string;
    path: string[];
    texts: ITextChange[];
}

/** The texts of one language, by the section (or the page) they belong to, in their order. */
function byPlace(texts: ITextChange[]): ITextPlace[] {
    const places = new Map<string, ITextPlace>();
    for (const text of texts) {
        const place = places.get(text.placeKey);
        if (place) place.texts.push(text);
        else places.set(text.placeKey, { place: text.place, path: text.path, texts: [text] });
    }
    return [...places.values()];
}

// Label on the left, the text on the right. When every text of a language changed the same way, the
// header badge says it and the rows stay plain; in a mixed language every row gets a thin bar in the
// colour of its badge. Shared objects, as a language can have many rows.
const TEXT_ROW_BASE: CSSProperties = {
    gridTemplateColumns: 'minmax(6rem, 1fr) 2fr', gap: 'var(--mantine-spacing-xs)', alignItems: 'baseline', paddingLeft: 'var(--mantine-spacing-xs)',
};
const TEXT_ROW_PLAIN: CSSProperties = { ...TEXT_ROW_BASE, borderLeft: '3px solid transparent' };
const TEXT_ROW_MARKED: Record<ITextChange['kind'], CSSProperties> = {
    added: { ...TEXT_ROW_BASE, borderLeft: '3px solid var(--mantine-color-green-filled)' },
    changed: { ...TEXT_ROW_BASE, borderLeft: '3px solid var(--mantine-color-blue-filled)' },
    removed: { ...TEXT_ROW_BASE, borderLeft: '3px solid var(--mantine-color-red-filled)' },
};

/** Whether a language mixes added, changed and removed texts, so each row needs its own marker. */
const isMixed = (language: { added: number; changed: number; removed: number }): boolean =>
    [language.added, language.changed, language.removed].filter((count) => count > 0).length > 1;

function TextsCard({ languages }: { languages: ILanguageTexts[] }): ReactElement {
    return (
        <Card withBorder p="sm">
            <Stack gap="xs">
                <Text fw={600}>Texts by language</Text>
                <Accordion multiple variant="contained" chevronPosition="left">
                    {languages.map((language) => (
                        <Accordion.Item key={language.languageId} value={language.languageId}>
                            <Accordion.Control><LanguageHeader language={language} /></Accordion.Control>
                            <Accordion.Panel>
                                <LanguagePlaces texts={language.texts} mixed={isMixed(language)} />
                            </Accordion.Panel>
                        </Accordion.Item>
                    ))}
                </Accordion>
            </Stack>
        </Card>
    );
}

/** The texts of one language by place; a long list shows its first places and "Show more". */
function LanguagePlaces({ texts, mixed }: { texts: ITextChange[]; mixed: boolean }): ReactElement {
    const [showAll, setShowAll] = useState(false);
    const places = byPlace(texts);
    const shown = showAll || places.length <= TEXT_PLACES_SHOWN + 1 ? places : places.slice(0, TEXT_PLACES_SHOWN);
    return (
        <Stack gap="sm">
            {shown.map((place, placeIndex) => (
                <Stack key={`${place.place}-${placeIndex}`} gap="xs">
                    {placeIndex > 0 && <Divider />}
                    <div>
                        {place.path.length > 0 && <Text size="xs" c="dimmed">{`${place.path.join(' › ')} ›`}</Text>}
                        <Text size="sm" fw={600}>{place.place}</Text>
                    </div>
                    {place.texts.map((text) => (
                        <Box key={text.field} display="grid" style={mixed ? TEXT_ROW_MARKED[text.kind] : TEXT_ROW_PLAIN}>
                            <Text size="xs" c="dimmed">{text.label}</Text>
                            <TextValue text={text} mixed={mixed} />
                        </Box>
                    ))}
                </Stack>
            ))}
            {shown.length < places.length && <ShowMore hidden={places.length - shown.length} word="place" onClick={() => setShowAll(true)} />}
        </Stack>
    );
}

/** An added text as it is; a removed one dimmed and struck through; a changed one as old → new. */
function TextValue({ text, mixed }: { text: ITextChange; mixed: boolean }): ReactElement {
    if (text.kind === 'added') return <Value value={text.newValue} caption={mixed ? 'Added' : undefined} />;
    if (text.kind === 'removed') return <Value value={text.oldValue} old caption="Removed" />;
    return (
        <Group gap={6} wrap="wrap" align="baseline">
            <Value value={text.oldValue} old caption="Before" />
            <Text size="sm" c="dimmed" aria-hidden>→</Text>
            <Value value={text.newValue} caption="After" />
        </Group>
    );
}

// Lines of the JSON diff: what went in red with "−", what came in green with "+"; the sign carries the meaning.
const DIFF_LINE_BASE: CSSProperties = { display: 'flex', whiteSpace: 'pre', paddingRight: 'var(--mantine-spacing-xs)' };
const DIFF_LINE = {
    same: { sign: ' ', style: DIFF_LINE_BASE },
    removed: { sign: '−', style: { ...DIFF_LINE_BASE, background: 'var(--mantine-color-red-light)', color: 'var(--mantine-color-red-light-color)' } },
    added: { sign: '+', style: { ...DIFF_LINE_BASE, background: 'var(--mantine-color-green-light)', color: 'var(--mantine-color-green-light-color)' } },
} as const;
const DIFF_GUTTER: CSSProperties = { flex: '0 0 2ch', textAlign: 'center', userSelect: 'none' };
const DIFF_BOX: CSSProperties = {
    overflowX: 'auto',
    fontFamily: 'var(--mantine-font-family-monospace)',
    fontSize: 'var(--mantine-font-size-xs)',
    lineHeight: 1.5,
    border: '1px solid var(--mantine-color-default-border)',
    borderRadius: 'var(--mantine-radius-sm)',
};
const DIFF_CONTENT: CSSProperties = { width: 'max-content', minWidth: '100%' };
const FOLD_ROW: CSSProperties = { display: 'block', width: '100%', padding: '2px var(--mantine-spacing-xs)', background: 'var(--mantine-color-gray-light)' };

/** The folded JSON part; the diff is only worked out once it is opened. */
function TechnicalDetails({ older, newer }: { older: unknown; newer: unknown }): ReactElement {
    const [open, setOpen] = useState(false);
    return (
        <details onToggle={(event) => setOpen(event.currentTarget.open)}>
            <summary style={{ cursor: 'pointer' }}>Technical details (JSON)</summary>
            {open && <JsonDiff older={older} newer={newer} />}
        </details>
    );
}

/** The two stored page structures as one line diff; long unchanged stretches stay folded until opened. */
function JsonDiff({ older, newer }: { older: unknown; newer: unknown }): ReactElement {
    const blocks = useMemo(() => foldUnchanged(diffLines(jsonLines(older), jsonLines(newer))), [older, newer]);
    const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set());
    return (
        <Stack gap={4} mt="xs">
            <Text size="xs" c="dimmed">− only in the older version, + only in the newer version</Text>
            <Box role="region" aria-label="Changed lines of the page structure, older to newer" tabIndex={0} style={DIFF_BOX}>
                <div style={DIFF_CONTENT}>
                    {blocks.map((block, blockIndex) => (block.kind === 'folded' && !opened.has(blockIndex) ? (
                        <UnstyledButton
                            key={blockIndex}
                            fz="xs"
                            c="dimmed"
                            ff="monospace"
                            style={FOLD_ROW}
                            onClick={() => setOpened((current) => new Set(current).add(blockIndex))}
                        >
                            {`… ${plural(block.lines.length, 'unchanged line')} (show)`}
                        </UnstyledButton>
                    ) : block.lines.map((line, lineIndex) => (
                        <div key={`${blockIndex}-${lineIndex}`} style={DIFF_LINE[line.kind].style}>
                            <span style={DIFF_GUTTER}>{DIFF_LINE[line.kind].sign}</span>
                            <span>{line.text}</span>
                        </div>
                    ))))}
                </div>
            </Box>
        </Stack>
    );
}
