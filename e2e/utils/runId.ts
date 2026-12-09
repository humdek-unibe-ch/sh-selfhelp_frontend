/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * A name that no other run and no other Playwright worker uses, for the `qa_` data a test creates on the
 * kept-alive QA stack (`npm run test:dev`): several workers and several runs share one database, so a test
 * makes its own data under its own name and removes only that (canonical Testing Rules 9, 10 and 14).
 *
 * Time, process number and a counter make it unique without a random number, so a name read back from
 * a log or a picture can be traced to its run.
 */
let counter = 0;

export function runId(label = 'run'): string {
    counter += 1;
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'run';
    return `qa_${slug}_${Date.now().toString(36)}${process.pid.toString(36)}${counter.toString(36)}`;
}
