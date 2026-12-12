/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

'use client';



import { useMemo, useState } from 'react';

import {

    Button,

    Group,

    Image,

    NumberInput,

    Paper,

    Select,

    Stack,

    Text,

    Title,

} from '@mantine/core';

import { useAdminPages } from '../../../../hooks/useAdminPages';

import { useAssets } from '../../../../hooks/useAssets';

import { getAssetUrl } from '../../../../utils/asset-url.utils';
import { assetFileLabel } from '../assets/assets.utils';
import { usePublicLanguages } from '../../../../hooks/useLanguages';
import { LocaleTabBadges } from '../shared/locale-tabs/LocaleTabBadges';
import { TextEntryInput, textField } from '../shared/text-entry/TextEntryInput';
import { HistoryActionIcon, RevisionHistoryModal } from '../../shared/history';




interface INavigationSettingsFormState {

    web_header_search_mode: string;

    web_header_search_min_chars: number;

    web_header_search_result_limit: number;

    search_field_policy: string;

    search_default_visibility: string;

    web_guest_start_page_id: number | null;

    web_user_start_page_id: number | null;

    web_user_start_mode: string;

    mobile_guest_start_page_id: number | null;

    mobile_user_start_page_id: number | null;

    mobile_user_start_mode: string;

    mobile_start_page_source: string;

    route_sync_old_route_policy: string;

    logo_asset_path: string | null;

    /** The logo alt text per language id (`translations[].logo_alt` of the settings). */
    logo_alt: Record<number, string>;

    logo_link_page_id: number | null;

    logo_size: string;

    logo_variant: string;

}



/** The logo alt texts of the settings answer, by language id; a language without a text is left out. */
export function logoAltFromTranslations(translations: unknown): Record<number, string> {
    const result: Record<number, string> = {};
    for (const row of Array.isArray(translations) ? translations : []) {
        if (row && typeof row === 'object' && typeof row.language_id === 'number' && typeof row.logo_alt === 'string' && row.logo_alt !== '') {
            result[row.language_id] = row.logo_alt;
        }
    }
    return result;
}

function settingsToFormState(settings: Record<string, unknown>): INavigationSettingsFormState {

    return {

        web_header_search_mode: String(settings.web_header_search_mode ?? 'content_index'),

        web_header_search_min_chars: Number(settings.web_header_search_min_chars ?? 2),

        web_header_search_result_limit: Number(settings.web_header_search_result_limit ?? 8),

        search_field_policy: String(settings.search_field_policy ?? 'all_display_text'),

        search_default_visibility: String(settings.search_default_visibility ?? 'all_accessible_pages'),

        web_guest_start_page_id: settings.web_guest_start_page_id ? Number(settings.web_guest_start_page_id) : null,

        web_user_start_page_id: settings.web_user_start_page_id ? Number(settings.web_user_start_page_id) : null,

        web_user_start_mode: String(settings.web_user_start_mode ?? 'fixed_page'),

        mobile_guest_start_page_id: settings.mobile_guest_start_page_id ? Number(settings.mobile_guest_start_page_id) : null,

        mobile_user_start_page_id: settings.mobile_user_start_page_id ? Number(settings.mobile_user_start_page_id) : null,

        mobile_user_start_mode: String(settings.mobile_user_start_mode ?? 'fixed_page'),

        mobile_start_page_source: String(settings.mobile_start_page_source ?? 'same_as_web'),

        route_sync_old_route_policy: String(settings.route_sync_old_route_policy ?? 'ask'),

        logo_asset_path: typeof settings.logo_asset_path === 'string' && settings.logo_asset_path !== '' ? settings.logo_asset_path : null,

        logo_alt: logoAltFromTranslations(settings.translations),

        logo_link_page_id: settings.logo_link_page_id ? Number(settings.logo_link_page_id) : null,

        logo_size: String(settings.logo_size ?? 'md'),

        logo_variant: String(settings.logo_variant ?? 'logo-and-name'),

    };

}



function formStateToPayload(state: INavigationSettingsFormState): Record<string, unknown> {

    return {

        web_header_search_mode: state.web_header_search_mode,

        web_header_search_min_chars: state.web_header_search_min_chars,

        web_header_search_result_limit: state.web_header_search_result_limit,

        search_field_policy: state.search_field_policy,

        search_default_visibility: state.search_default_visibility,

        web_guest_start_page_id: state.web_guest_start_page_id,

        web_user_start_page_id: state.web_user_start_page_id,

        web_user_start_mode: state.web_user_start_mode,

        mobile_guest_start_page_id: state.mobile_guest_start_page_id,

        mobile_user_start_page_id: state.mobile_user_start_page_id,

        mobile_user_start_mode: state.mobile_user_start_mode,

        mobile_start_page_source: state.mobile_start_page_source,

        route_sync_old_route_policy: state.route_sync_old_route_policy,

        logo_asset_path: state.logo_asset_path,

        translations: Object.entries(state.logo_alt)
            .filter(([, text]) => text.trim() !== '')
            .map(([languageId, text]) => ({ language_id: Number(languageId), logo_alt: text.trim() })),

        logo_link_page_id: state.logo_link_page_id,

        logo_size: state.logo_size,

        logo_variant: state.logo_variant,

    };

}



function formStatesEqual(a: INavigationSettingsFormState, b: INavigationSettingsFormState): boolean {

    return JSON.stringify(a) === JSON.stringify(b);

}



interface INavigationSettingsFormProps {

    settings: Record<string, unknown>;

    onSave: (payload: Record<string, unknown>) => void;

    isSaving: boolean;

    readOnly?: boolean;

}



function NavigationSettingsForm({

    settings,

    onSave,

    isSaving,

    readOnly = false,

}: INavigationSettingsFormProps): React.ReactElement {

    const { pages } = useAdminPages();

    const pageOptions = useMemo(

        () => (pages ?? []).map((page) => ({

            value: String(page.id_pages),

            label: page.title && page.title.trim() !== '' ? `${page.title} \u00b7 ${page.keyword}` : page.keyword,

        })),

        [pages],

    );

    // fresh: newly uploaded assets appear in the picker without a full
    // browser refresh (refetch on mount + window focus).
    const { data: assetsData } = useAssets({ pageSize: 500 }, { fresh: true });

    const imageAssetOptions = useMemo(() => {

        const assets = assetsData?.assets ?? [];

        return assets

            // Stored files have no extension; the recorded MIME type decides.
            .filter((asset) => asset.mime_type?.startsWith('image/') ?? false)

            .map((asset) => ({

                // Persist the delivery URL.
                value: asset.url,

                label: assetFileLabel(asset),

            }));

    }, [assetsData]);



    const savedState = useMemo(() => settingsToFormState(settings), [settings]);

    const [formState, setFormState] = useState<INavigationSettingsFormState>(

        () => settingsToFormState(settings),

    );



    const isDirty = !formStatesEqual(formState, savedState);



    const update = <K extends keyof INavigationSettingsFormState>(

        key: K,

        value: INavigationSettingsFormState[K],

    ): void => {

        setFormState((current) => ({ ...current, [key]: value }));

    };

    // The logo alt is a text per language: one language switch, the default language shown greyed while one has none
    const { languages, defaultLanguage: defaultAltLanguage } = usePublicLanguages();
    const [altLanguageId, setAltLanguageId] = useState('');
    const [historyOpen, setHistoryOpen] = useState(false);
    const altLanguage = languages.find((language) => String(language.id) === altLanguageId) ?? languages[0];
    const setAlt = (languageId: number, text: string): void => {
        const next = { ...formState.logo_alt };
        if (text === '') {
            delete next[languageId];
        } else {
            next[languageId] = text;
        }
        update('logo_alt', next);
    };



    return (

        <Stack gap="md">

            <Group justify="space-between" align="flex-start">

                <div>

                    <Group gap={4}>
                        <Title order={4}>Navigation settings</Title>
                        <HistoryActionIcon itemLabel="navigation settings" onOpen={() => setHistoryOpen(true)} />
                    </Group>
                    <RevisionHistoryModal
                        opened={historyOpen}
                        onClose={() => setHistoryOpen(false)}
                        kind="navigation_settings"
                        itemId={null}
                        title="History · navigation settings"
                    />

                    <Text size="sm" c="dimmed" mt={4}>

                        Changes on this tab are not saved automatically. Review your updates, then click Save settings.

                    </Text>

                </div>

                {!readOnly ? (

                    <Group gap="sm" align="center">

                        {isDirty ? (

                            <Text size="sm" c="yellow.4">

                                Unsaved changes

                            </Text>

                        ) : null}

                        <Button

                            variant="default"

                            disabled={!isDirty || isSaving}

                            onClick={() => setFormState(savedState)}

                        >

                            Discard

                        </Button>

                        <Button

                            loading={isSaving}

                            disabled={!isDirty}

                            onClick={() => onSave(formStateToPayload(formState))}

                        >

                            Save settings

                        </Button>

                    </Group>

                ) : null}

            </Group>



            <Paper withBorder radius="md" p="lg">

                <Stack gap="md">

                    <div>

                        <Text fw={600}>Branding</Text>

                        <Text size="sm" c="dimmed">

                            Logo shown in the web header and the mobile drawer. Upload images under Assets first.

                        </Text>

                    </div>

                    <Group align="flex-start" gap="md" wrap="nowrap">

                        <Paper

                            withBorder

                            radius="md"

                            p="xs"

                            w={96}

                            h={96}

                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}

                        >

                            {formState.logo_asset_path ? (

                                <Image

                                    src={getAssetUrl(formState.logo_asset_path)}

                                    alt={(altLanguage ? formState.logo_alt[altLanguage.id] : undefined) || 'Logo preview'}

                                    fit="contain"

                                    mah={80}

                                    maw={80}

                                />

                            ) : (

                                <Text size="xs" c="dimmed" ta="center">No logo selected</Text>

                            )}

                        </Paper>

                        <Stack gap="sm" style={{ flex: 1 }}>

                            <Select

                                label="Logo image"

                                description="Falls back to the text logo when empty."

                                searchable

                                clearable

                                data={imageAssetOptions}

                                value={formState.logo_asset_path}

                                onChange={(value) => update('logo_asset_path', value)}

                                disabled={readOnly}

                            />

                            <Group grow align="flex-start">

                                <Stack gap={4}>
                                    {languages.length > 1 && (
                                        <LocaleTabBadges
                                            languages={languages.map((language) => ({
                                                id: language.id,
                                                language: language.language,
                                                locale: language.locale,
                                                hasTranslation: (formState.logo_alt[language.id] ?? '').trim() !== '',
                                            }))}
                                            activeLanguageId={altLanguage ? String(altLanguage.id) : ''}
                                            onActiveLanguageChange={setAltLanguageId}
                                        />
                                    )}
                                    {altLanguage ? (
                                        <TextEntryInput
                                            field={textField('logo_alt', 'Logo alt text', undefined, 'text', 'Accessible name, also used as the text logo.')}
                                            language={altLanguage}
                                            value={formState.logo_alt[altLanguage.id] ?? ''}
                                            onChange={(next) => setAlt(altLanguage.id, next)}
                                            inherited={defaultAltLanguage && defaultAltLanguage.id !== altLanguage.id
                                                ? { language: defaultAltLanguage, value: formState.logo_alt[defaultAltLanguage.id] ?? '' }
                                                : null}
                                            onReset={defaultAltLanguage && defaultAltLanguage.id !== altLanguage.id
                                                ? () => setAlt(altLanguage.id, '')
                                                : undefined}
                                            disabled={readOnly}
                                        />
                                    ) : null}
                                </Stack>

                                <Select

                                    label="Logo links to"

                                    description="Page opened on logo click. Empty = home."

                                    searchable

                                    clearable

                                    data={pageOptions}

                                    value={formState.logo_link_page_id ? String(formState.logo_link_page_id) : null}

                                    onChange={(value) => update('logo_link_page_id', value ? Number(value) : null)}

                                    disabled={readOnly}

                                />

                            </Group>

                            <Group grow align="flex-start">

                                <Select

                                    label="Logo size"

                                    description="Rendered height in the header / drawer."

                                    data={[

                                        { value: 'sm', label: 'Small (24 px)' },

                                        { value: 'md', label: 'Medium (32 px)' },

                                        { value: 'lg', label: 'Large (44 px)' },

                                        { value: 'xl', label: 'Extra large (56 px)' },

                                    ]}

                                    value={formState.logo_size}

                                    onChange={(value) => update('logo_size', value ?? 'md')}

                                    disabled={readOnly}

                                />

                                <Select

                                    label="Logo display"

                                    description="How logo and site name are combined."

                                    data={[

                                        { value: 'logo-and-name', label: 'Logo + name' },

                                        { value: 'logo-only', label: 'Logo only' },

                                        { value: 'name-only', label: 'Name only' },

                                    ]}

                                    value={formState.logo_variant}

                                    onChange={(value) => update('logo_variant', value ?? 'logo-and-name')}

                                    disabled={readOnly}

                                />

                            </Group>

                        </Stack>

                    </Group>

                </Stack>

            </Paper>



            <Paper withBorder radius="md" p="lg">

                <Stack gap="md">

                    <div>

                        <Text fw={600}>Start & search</Text>

                    </div>

                    <Select

                        label="Web header search mode"

                        data={[

                            { value: 'off', label: 'Off' },

                            { value: 'menu_pages', label: 'Menu pages only' },

                            { value: 'searchable_pages', label: 'Searchable pages' },

                            { value: 'content_index', label: 'Content index' },

                        ]}

                        value={formState.web_header_search_mode}

                        onChange={(value) => update('web_header_search_mode', value ?? 'content_index')}

                        disabled={readOnly}

                    />

                    <Group grow align="flex-start">

                        <NumberInput

                            label="Min chars"

                            value={formState.web_header_search_min_chars}

                            onChange={(value) => update('web_header_search_min_chars', Number(value) || 2)}

                            min={1}

                            disabled={readOnly}

                        />

                        <NumberInput

                            label="Result limit"

                            value={formState.web_header_search_result_limit}

                            onChange={(value) => update('web_header_search_result_limit', Number(value) || 8)}

                            min={1}

                            max={50}

                            disabled={readOnly}

                        />

                    </Group>

                    <Select

                        label="Search field policy"

                        data={[

                            { value: 'all_display_text', label: 'All display text' },

                            { value: 'page_metadata_only', label: 'Page metadata only' },

                        ]}

                        value={formState.search_field_policy}

                        onChange={(value) => update('search_field_policy', value ?? 'all_display_text')}

                        disabled={readOnly}

                    />

                    <Select

                        label="Default search visibility"

                        data={[

                            { value: 'all_accessible_pages', label: 'All accessible pages' },

                            { value: 'menu_pages_only', label: 'Menu pages only' },

                        ]}

                        value={formState.search_default_visibility}

                        onChange={(value) => update('search_default_visibility', value ?? 'all_accessible_pages')}

                        disabled={readOnly}

                    />

                    <Select

                        label="Web guest start page"

                        searchable

                        clearable

                        data={pageOptions}

                        value={formState.web_guest_start_page_id ? String(formState.web_guest_start_page_id) : null}

                        onChange={(value) => update('web_guest_start_page_id', value ? Number(value) : null)}

                        disabled={readOnly}

                    />

                    <Select

                        label="Web logged-in start page"

                        searchable

                        clearable

                        data={pageOptions}

                        value={formState.web_user_start_page_id ? String(formState.web_user_start_page_id) : null}

                        onChange={(value) => update('web_user_start_page_id', value ? Number(value) : null)}

                        disabled={readOnly}

                    />

                    <Select

                        label="Web logged-in start mode"

                        data={[

                            { value: 'fixed_page', label: 'Fixed landing page' },

                            { value: 'last_visited_then_fixed_page', label: 'Last visited, then fixed page' },

                        ]}

                        value={formState.web_user_start_mode}

                        onChange={(value) => update('web_user_start_mode', value ?? 'fixed_page')}

                        disabled={readOnly}

                    />

                    <Select

                        label="Mobile start page source"

                        data={[

                            { value: 'same_as_web', label: 'Same as web' },

                            { value: 'custom_mobile_pages', label: 'Custom mobile pages' },

                        ]}

                        value={formState.mobile_start_page_source}

                        onChange={(value) => update('mobile_start_page_source', value ?? 'same_as_web')}

                        disabled={readOnly}

                    />

                    <Select

                        label="Mobile guest start page"

                        searchable

                        clearable

                        disabled={readOnly || formState.mobile_start_page_source !== 'custom_mobile_pages'}

                        data={pageOptions}

                        value={formState.mobile_guest_start_page_id ? String(formState.mobile_guest_start_page_id) : null}

                        onChange={(value) => update('mobile_guest_start_page_id', value ? Number(value) : null)}

                    />

                    <Select

                        label="Mobile logged-in start page"

                        searchable

                        clearable

                        disabled={readOnly || formState.mobile_start_page_source !== 'custom_mobile_pages'}

                        data={pageOptions}

                        value={formState.mobile_user_start_page_id ? String(formState.mobile_user_start_page_id) : null}

                        onChange={(value) => update('mobile_user_start_page_id', value ? Number(value) : null)}

                    />

                    <Select

                        label="Mobile logged-in start mode"

                        data={[

                            { value: 'fixed_page', label: 'Fixed landing page' },

                            { value: 'last_visited_then_fixed_page', label: 'Last visited, then fixed page' },

                        ]}

                        value={formState.mobile_user_start_mode}

                        onChange={(value) => update('mobile_user_start_mode', value ?? 'fixed_page')}

                        disabled={readOnly}

                    />

                    <Select

                        label="Route sync old-route policy"

                        data={[

                            { value: 'ask', label: 'Ask on each save' },

                            { value: 'keep_alias', label: 'Keep old route as alias' },

                            { value: 'remove_old_route', label: 'Remove old route' },

                        ]}

                        value={formState.route_sync_old_route_policy}

                        onChange={(value) => update('route_sync_old_route_policy', value ?? 'ask')}

                        disabled={readOnly}

                    />

                </Stack>

            </Paper>



            {readOnly ? (

                <Text size="sm" c="dimmed">Read-only — you need navigation update permission to change settings.</Text>

            ) : null}

        </Stack>

    );

}



export function NavigationSettingsPanel({

    settings,

    onSave,

    isSaving,

    readOnly = false,

}: {

    settings: Record<string, unknown>;

    onSave: (payload: Record<string, unknown>) => void;

    isSaving: boolean;

    readOnly?: boolean;

}): React.ReactElement {

    const settingsKey = useMemo(() => JSON.stringify(settings), [settings]);



    return (

        <NavigationSettingsForm

            key={settingsKey}

            settings={settings}

            onSave={onSave}

            isSaving={isSaving}

            readOnly={readOnly}

        />

    );

}

