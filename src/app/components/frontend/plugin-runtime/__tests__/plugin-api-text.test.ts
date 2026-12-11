/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import type { IPluginApi } from '@selfhelp/shared/plugin-sdk';
import { PluginRuntime, type IPluginManifestEntry } from '../PluginRuntime';

function apiOf(runtime: PluginRuntime): IPluginApi {
    const entry = { pluginId: 'demo', version: '1.0.0' } as IPluginManifestEntry;
    return (runtime as unknown as { buildPluginApi(e: IPluginManifestEntry): IPluginApi }).buildPluginApi(entry);
}

describe('IPluginApi.text on the web host', () => {
    it('prefixes the plugin id, fills params, returns an unknown key', () => {
        const runtime = new PluginRuntime();
        const api = apiOf(runtime);

        expect(api.text('greeting')).toBe('greeting');

        runtime.setSystemTexts({ 'demo.greeting': 'Hallo {{name}}' });

        expect(api.text('greeting', { name: 'Ada' })).toBe('Hallo Ada');
        expect(api.text('missing')).toBe('missing');
    });
});
