/**
 * Compares the digests in this Node and in the browsers named as arguments:
 *
 *   npm install --no-save playwright && npx playwright install
 *   npm run engines -- chromium firefox webkit
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';

import * as trig from '../index.js';
import { EVERYDAY, FULL_RANGE, report } from './digest.js';

const platform = `${process.platform} ${process.arch}`;
const rows = [{ engine: `Node ${process.versions.node} (V8 ${process.versions.v8})`, ...report(trig) }];

const browsers = process.argv.slice(2);
if (browsers.length > 0) {
    const playwright = await import('playwright');
    const server = createServer((request, response) => {
        if (request.url === '/index.js' || request.url === '/test/digest.js') {
            response.setHeader('Content-Type', 'text/javascript');
            response.end(readFileSync(new URL(`..${request.url}`, import.meta.url)));
        } else {
            response.setHeader('Content-Type', 'text/html');
            response.end('<!doctype html><title>bitexact-trig</title>');
        }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    for (const name of browsers) {
        const browser = await playwright[name].launch();
        const page = await browser.newPage();
        await page.goto(`http://127.0.0.1:${server.address().port}/`);
        const answer = await page.evaluate(async () => {
            const { report } = await import('/test/digest.js');
            return report(await import('/index.js'));
        });
        rows.push({ engine: `${name} ${browser.version()}`, ...answer });
        await browser.close();
    }
    server.close();
}

const table = [
    '| Engine | Platform | `Math` | `bitexact-trig` | `bitexact-trig`, all doubles |',
    '|---|---|---|---|---|',
    ...rows.map((row) => `| ${row.engine} | ${platform} | ${row.builtIn} | ${row.everyday} | ${row.fullRange} |`),
].join('\n');

console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
}
if (rows.some((row) => row.everyday !== EVERYDAY || row.fullRange !== FULL_RANGE)) {
    console.error(`Different bits: expected ${EVERYDAY} and ${FULL_RANGE}.`);
    process.exitCode = 1;
}
