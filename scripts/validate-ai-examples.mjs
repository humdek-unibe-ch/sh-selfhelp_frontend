/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Schema-driven, DB-free validator for the curated AI section examples.
 *
 * Replaces the old `fix-ai-examples.mjs` (which patched fields that no longer
 * exist). Instead of a hand-written field list it validates every example in
 * `examples/sections/` against
 * `docs/reference/ai-prompts/style-schema.snapshot.json` — a committed snapshot
 * of the backend live style catalog (the same schema the runtime prompt is
 * built from, so CI needs no database).
 *
 * An example is a section bundle (`selfhelp/section-bundle`, version `3.0`):
 * every section holds its `properties` (field name -> one value for everybody)
 * and its `texts` (text key -> locale -> text), and nothing else.
 *
 * Checks (drift cannot silently return):
 *   - JSON syntax + the bundle envelope (`bundle_format`, `bundle_version`);
 *   - known style (`unknown_style`);
 *   - no other key on a section (`fields` and `global_fields` are gone: `unknown_key`);
 *   - field valid for style (`invalid_field_for_style`); the five settings
 *     (`condition`, `data_config`, `css`, `css_mobile`, `debug`) are properties
 *     of every section;
 *   - no obsolete naming (`mantine_*`, or `shared_*` other than the reserved
 *     `shared_width` / `shared_height` / `shared_icon`);
 *   - where a field goes (`text_in_properties`: a content field under
 *     `properties`; `property_in_texts`: a property under `texts`);
 *   - texts use real locales, never `all`, and carry the default content
 *     language; the text of an item of a structured property (an option) sits
 *     under `<field>.<item id>` for an item the property lists
 *     (`unknown_text_key`);
 *   - structural slot constraints (slot child under required parent, required
 *     slot children under parent);
 *   - css_mobile classified through `@selfhelp/shared` without unexpected drops
 *     (a dropped token would silently vanish on native);
 *   - render-target compatibility (warn when a style is not `both`);
 *   - defaults omitted (warning — keeps examples compact).
 *
 * Enum *value* membership is intentionally not enforced here (the snapshot is
 * generated from an audit that omits option lists, and the importer enforces
 * enums server-side). Everything above is enforced.
 *
 * Usage (from the frontend repo root):
 *   node scripts/validate-ai-examples.mjs
 * Exit code 1 when any example has errors. The same exported functions back
 * `src/app/components/frontend/styles/__tests__/aiExamples.validation.test.ts`.
 */
import { readdir, readFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { classifyClassString, encodeTextKeySegment } from '@selfhelp/shared';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, '..');
// All curated examples now live in the consolidated `examples/` tree
// (`examples/sections/` = single-section/page-content samples; `examples/cms-in-cms/`
// = importable page bundles). The schema snapshot stays under docs/reference.
const DEFAULT_EXAMPLES_DIR = join(REPO_ROOT, 'examples', 'sections');
const DEFAULT_SNAPSHOT_PATH = join(REPO_ROOT, 'docs', 'reference', 'ai-prompts', 'style-schema.snapshot.json');

const BUNDLE_FORMAT = 'selfhelp/section-bundle';
const BUNDLE_VERSION = '3.0';
// languages table — the real human locales of the install.
const REAL_LOCALES = new Set(['en-GB', 'de-CH']);
const RESERVED_SHARED = new Set(['shared_width', 'shared_height', 'shared_icon']);
// Properties of every section, whatever its style.
const SETTING_NAMES = new Set(['condition', 'data_config', 'css', 'css_mobile', 'debug']);
// The only keys of a section of a bundle.
const SECTION_KEYS = new Set(['section_name', 'style_name', 'properties', 'texts', 'position', 'children']);
// The members of an item of a structured property that name the item.
const ITEM_ID_MEMBERS = ['value', 'field', 'id'];

// Documented HARD slot contract (structural rules in the prompt base).
const SLOT_CHILD_TO_PARENT = {
    'accordion-item': 'accordion',
    tab: 'tabs',
    'card-segment': 'card',
    'grid-column': 'grid',
    'list-item': 'list',
    'progress-section': 'progress-root',
    'timeline-item': 'timeline',
};
const SLOT_PARENT_TO_CHILD = Object.fromEntries(
    Object.entries(SLOT_CHILD_TO_PARENT).map(([child, parent]) => [parent, child]),
);

export async function loadSnapshot(snapshotPath = DEFAULT_SNAPSHOT_PATH) {
    return JSON.parse(await readFile(snapshotPath, 'utf8'));
}

/** The items of a structured property as a list, or null when it is no list of items. */
function itemsOf(value) {
    let parsed = value;
    if (typeof value === 'string') {
        try {
            parsed = JSON.parse(value);
        } catch {
            return null;
        }
    }
    return Array.isArray(parsed) ? parsed : null;
}

/** The encoded ids of the items a structured property lists (what the second segment of an item text key names). */
function itemSegmentsOf(value) {
    const items = itemsOf(value);
    if (items === null) return null;
    const segments = new Set();
    for (const item of items) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        for (const member of ITEM_ID_MEMBERS) {
            if (typeof item[member] === 'string' && item[member] !== '') {
                segments.add(encodeTextKeySegment(item[member]));
            }
        }
    }
    return segments;
}

/**
 * Validate a parsed example (a section bundle) against the schema snapshot.
 * @returns {{ errors: Array<{file:string,path:string,message:string}>, warnings: Array<{file:string,path:string,message:string}> }}
 */
export function validateTree(bundle, snapshot, file = '<inline>') {
    const errors = [];
    const warnings = [];
    const styles = (snapshot && snapshot.styles) || {};
    const err = (path, message) => errors.push({ file, path, message });
    const warn = (path, message) => warnings.push({ file, path, message });

    // Locale contract, data-driven from the snapshot (falls back to the seeded
    // baseline). `default` is the CMS default content language: a text
    // missing it renders EMPTY for the default audience, because the render-time
    // fallback only fills the other languages from the default.
    const langCfg = (snapshot && snapshot.languages) || {};
    const defaultContentLocale =
        typeof langCfg.default === 'string' && langCfg.default !== '' ? langCfg.default : 'de-CH';
    const realLocales = new Set(
        Array.isArray(langCfg.content) && langCfg.content.length > 0 ? langCfg.content : [...REAL_LOCALES],
    );

    function checkProperty(styleName, styleDef, name, value, path) {
        if (name.startsWith('mantine_')) {
            err(path, `obsolete field naming "${name}" (the mantine_ prefix was removed).`);
        }
        if (name.startsWith('shared_') && !RESERVED_SHARED.has(name)) {
            err(path, `obsolete prefixed field "${name}"; only shared_width/shared_height/shared_icon keep the shared_ prefix.`);
        }

        const isSetting = SETTING_NAMES.has(name);
        const fdef = styleDef.fields[name];
        if (!fdef && !isSetting) {
            err(path, `invalid_field_for_style: "${name}" is not a field of "${styleName}".`);
            return;
        }
        if (fdef && fdef.scope === 'content') {
            err(path, `text_in_properties: "${name}" is a content field; it belongs under "texts" (one entry per content language).`);
            return;
        }
        if (typeof value !== 'string' && (typeof value !== 'object' || value === null)) {
            err(path, 'a property value is a string, or the list or object of a structured (json) field; a boolean is the string "0" / "1".');
            return;
        }
        if (typeof value === 'string' && fdef && fdef.default !== undefined && fdef.default !== null && value === String(fdef.default)) {
            warn(path, `value equals the DB default ("${fdef.default}") — omit it to stay compact.`);
        }

        if (name === 'css_mobile' && typeof value === 'string' && value.trim() !== '') {
            const drops = [];
            classifyClassString(value, (decision) => {
                if (decision.kind === 'drop') drops.push(decision.className);
            });
            if (drops.length > 0) {
                err(
                    path,
                    `tokens dropped on native (not in the mobile allow-list): ${drops.join(', ')}. Keep prefixed/variant/unsupported tokens in css instead.`,
                );
            }
        }
    }

    function checkText(styleName, styleDef, key, byLocale, path, node) {
        const dot = key.indexOf('.');
        const fieldName = dot === -1 ? key : key.slice(0, dot);
        const fdef = styleDef.fields[fieldName];
        if (!fdef) {
            err(path, `invalid_field_for_style: "${fieldName}" is not a field of "${styleName}".`);
            return;
        }

        if (dot === -1) {
            if (fdef.scope !== 'content') {
                err(path, `property_in_texts: "${fieldName}" is a property (scope=${fdef.scope}); it belongs under "properties".`);
                return;
            }
        } else if (fdef.scope === 'content') {
            err(path, `unknown_text_key: "${fieldName}" is a content field; it has no items, so its text key is "${fieldName}".`);
            return;
        } else {
            // The text of an item of a structured property: `<field>.<item id>`, for an item the property lists.
            const segments = itemSegmentsOf(node.properties ? node.properties[fieldName] : undefined);
            const itemSegment = key.split('.')[1];
            if (segments === null) {
                err(path, `unknown_text_key: "${key}" names an item of "${fieldName}", but the section lists no items there.`);
            } else if (!segments.has(itemSegment)) {
                err(path, `unknown_text_key: "${key}" names an item that "${fieldName}" does not list.`);
            }
        }

        if (typeof byLocale !== 'object' || byLocale === null || Array.isArray(byLocale)) {
            err(path, 'a text is an object of locale -> text, e.g. { "en-GB": "…", "de-CH": "…" }.');
            return;
        }
        const locales = Object.keys(byLocale);
        if (locales.length === 0) {
            warn(path, 'empty text — omit it.');
            return;
        }
        for (const locale of locales) {
            const valuePath = `${path}.${locale}`;
            if (typeof byLocale[locale] !== 'string') {
                err(valuePath, 'the text of a locale is a string.');
            } else if (locale === 'all') {
                err(valuePath, `text "${key}" must use a real locale (e.g. en-GB), never "all".`);
            } else if (!realLocales.has(locale)) {
                err(valuePath, `unknown_locale "${locale}" (registered real locales: ${[...realLocales].join(', ')}).`);
            }
        }

        // A text must carry the default content language or it is empty for the
        // default audience (render-time fallback only fills the other languages).
        if (!Object.prototype.hasOwnProperty.call(byLocale, defaultContentLocale)) {
            err(
                path,
                `text "${key}" is missing the default content language "${defaultContentLocale}"; it would render empty for the default audience. Author every text in all content languages (${[...realLocales].join(', ')}).`,
            );
        }
    }

    function walk(node, path, parentStyle) {
        if (!node || typeof node !== 'object' || Array.isArray(node)) {
            err(path, 'section must be a JSON object.');
            return;
        }
        const styleName = node.style_name;
        if (typeof styleName !== 'string' || styleName === '') {
            err(path, 'missing "style_name".');
            return;
        }
        const styleDef = styles[styleName];
        if (!styleDef) {
            err(path, `unknown_style: "${styleName}".`);
            return;
        }
        if (styleDef.renderTarget && styleDef.renderTarget !== 'both') {
            warn(path, `style "${styleName}" has renderTarget=${styleDef.renderTarget}; it will not render on every target.`);
        }

        const requiredParent = SLOT_CHILD_TO_PARENT[styleName];
        if (requiredParent && parentStyle !== requiredParent) {
            err(path, `"${styleName}" must be a direct child of "${requiredParent}" (found under ${parentStyle ?? 'root'}).`);
        }

        for (const key of Object.keys(node)) {
            if (!SECTION_KEYS.has(key)) {
                err(`${path}.${key}`, `unknown_key: "${key}" is not a key of a section; a section holds "properties" and "texts" (the old "fields" and "global_fields" are gone).`);
            }
        }

        if (node.properties !== undefined) {
            if (typeof node.properties !== 'object' || node.properties === null || Array.isArray(node.properties)) {
                err(`${path}.properties`, 'properties must be an object of field name -> value.');
            } else {
                for (const [name, value] of Object.entries(node.properties)) {
                    checkProperty(styleName, styleDef, name, value, `${path}.properties.${name}`);
                }
            }
        }

        if (node.texts !== undefined) {
            if (typeof node.texts !== 'object' || node.texts === null || Array.isArray(node.texts)) {
                err(`${path}.texts`, 'texts must be an object of text key -> locale -> text.');
            } else {
                for (const [key, byLocale] of Object.entries(node.texts)) {
                    checkText(styleName, styleDef, key, byLocale, `${path}.texts.${key}`, node);
                }
            }
        }

        if (node.children !== undefined) {
            if (!Array.isArray(node.children)) {
                err(`${path}.children`, 'children must be an array.');
            } else {
                const requiredChild = SLOT_PARENT_TO_CHILD[styleName];
                if (requiredChild && node.children.length === 0) {
                    warn(`${path}.children`, `"${styleName}" usually needs at least one "${requiredChild}" child.`);
                }
                node.children.forEach((child, i) => {
                    const childPath = `${path}.children[${i}]`;
                    if (requiredChild && child && typeof child === 'object' && child.style_name !== requiredChild) {
                        err(childPath, `"${styleName}" children must be "${requiredChild}" (found "${child.style_name}").`);
                    }
                    walk(child, childPath, styleName);
                });
            }
        }
    }

    if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) {
        err('$', `bundle_format: the top-level value must be a section bundle { "format": "${BUNDLE_FORMAT}", "version": "${BUNDLE_VERSION}", "sections": [ … ] }, not a bare array of sections.`);
        return { errors, warnings };
    }
    if (bundle.format !== BUNDLE_FORMAT) {
        err('$.format', `bundle_format: the format must be "${BUNDLE_FORMAT}".`);
    }
    if (bundle.version !== BUNDLE_VERSION) {
        err('$.version', `bundle_version: the version must be "${BUNDLE_VERSION}".`);
    }
    if (!Array.isArray(bundle.sections)) {
        err('$.sections', 'sections must be an array of sections.');
        return { errors, warnings };
    }
    bundle.sections.forEach((section, i) => walk(section, `sections[${i}]`, null));
    return { errors, warnings };
}

export async function validateAllExamples({ examplesDir = DEFAULT_EXAMPLES_DIR, snapshotPath = DEFAULT_SNAPSHOT_PATH } = {}) {
    const snapshot = await loadSnapshot(snapshotPath);
    const files = (await readdir(examplesDir)).filter((f) => f.endsWith('.json')).sort();
    const errors = [];
    const warnings = [];
    for (const file of files) {
        let parsed;
        try {
            parsed = JSON.parse(await readFile(join(examplesDir, file), 'utf8'));
        } catch (e) {
            errors.push({ file, path: '$', message: `invalid JSON: ${e instanceof Error ? e.message : String(e)}` });
            continue;
        }
        const result = validateTree(parsed, snapshot, file);
        errors.push(...result.errors);
        warnings.push(...result.warnings);
    }
    return { files, errors, warnings };
}

const invokedDirectly =
    typeof process.argv[1] === 'string' &&
    import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (invokedDirectly) {
    validateAllExamples()
        .then(({ files, errors, warnings }) => {
            for (const w of warnings) console.warn(`WARN  ${w.file} ${w.path}: ${w.message}`);
            for (const e of errors) console.error(`ERROR ${e.file} ${e.path}: ${e.message}`);
            console.log(`\nChecked ${files.length} example file(s): ${errors.length} error(s), ${warnings.length} warning(s).`);
            process.exit(errors.length > 0 ? 1 : 0);
        })
        .catch((err) => {
            console.error(err);
            process.exit(2);
        });
}
