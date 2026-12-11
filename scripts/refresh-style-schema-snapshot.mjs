/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Refreshes the DB-free style schema snapshot the AI example validator reads
 * (`docs/reference/ai-prompts/style-schema.snapshot.json`) from the backend's style audit.
 *
 * The audit is written from the live database catalog by the backend:
 *
 *   php scripts/build-style-audit.php        # in sh-selfhelp_backend, DATABASE_URL = the install's database
 *
 * and lands in `sh-selfhelp_backend/docs/reference/styles/style-field-audit.generated.json`. This script copies the
 * parts the validator needs from it: per style its render target and whether it takes children, per field its scope
 * (`content` fields are texts, `common` / `web` / `mobile` fields are properties), its type and its default. The
 * languages block of the existing snapshot is kept.
 *
 * Usage (from the frontend repo root):
 *   node scripts/refresh-style-schema-snapshot.mjs [path/to/style-field-audit.generated.json]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SNAPSHOT_PATH = join(HERE, '..', 'docs', 'reference', 'ai-prompts', 'style-schema.snapshot.json');
const DEFAULT_AUDIT_PATH = join(
    HERE, '..', '..', 'sh-selfhelp_backend', 'docs', 'reference', 'styles', 'style-field-audit.generated.json',
);

const auditPath = resolve(process.argv[2] ?? DEFAULT_AUDIT_PATH);
if (!existsSync(auditPath)) {
    console.error(`Style audit not found: ${auditPath}\nRun "php scripts/build-style-audit.php" in sh-selfhelp_backend first.`);
    process.exit(1);
}

const audit = JSON.parse(readFileSync(auditPath, 'utf8'));
const previous = existsSync(SNAPSHOT_PATH) ? JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) : {};
const { default: defaultLocale = 'de-CH', content = ['de-CH', 'en-GB'] } = previous.languages ?? {};

const styles = {};
for (const name of Object.keys(audit.styles).sort()) {
    const style = audit.styles[name];
    const fields = {};
    for (const fieldName of Object.keys(style.fields).sort()) {
        const { scope, type, default: fieldDefault } = style.fields[fieldName];
        fields[fieldName] = { scope, type, default: fieldDefault };
    }
    styles[name] = {
        renderTarget: style.render_target_db,
        canHaveChildren: style.can_have_children_db === 1,
        fields,
    };
}

const snapshot = {
    _comment:
        'DB-free schema snapshot consumed by scripts/validate-ai-examples.mjs and the AI-examples vitest. '
        + 'Generated from the backend live style catalog. Regenerate with: (backend) php scripts/build-style-audit.php, '
        + 'then (frontend) node scripts/refresh-style-schema-snapshot.mjs. A field with scope "content" is a text '
        + '(goes under "texts" in a bundle); every other scope is a property (goes under "properties").',
    generated_at: audit.generated_at,
    shared_version_at_generation: previous.shared_version_at_generation ?? null,
    languages: { default: defaultLocale, content },
    styles,
};

writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 4).replace(/\n/g, '\r\n')}\r\n`);
console.log(`Wrote docs/reference/ai-prompts/style-schema.snapshot.json (${Object.keys(styles).length} styles) from ${auditPath}`);
