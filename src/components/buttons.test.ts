import { describe, expect, it } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";

// React 19 ignores `defaultProps` on function components, so the
// react-bulma-components `<Button>` loses its default `renderAs: "button"`
// and renders as a `<div>` that keyboard users cannot activate.
// Every `<Button>` must therefore set `renderAs` explicitly.

function listTsxFiles(dir: string): string[] {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) return listTsxFiles(fullPath);
		return entry.name.endsWith(".tsx") ? [fullPath] : [];
	});
}

// Returns the text of the JSX opening tag starting at `start`, skipping `>`
// characters inside `{...}` expressions (e.g. arrow functions).
function openingTag(source: string, start: number): string {
	let depth = 0;
	for (let i = start; i < source.length; i++) {
		const char = source[i];
		if (char === "{") depth++;
		else if (char === "}") depth--;
		else if (char === ">" && depth === 0) return source.slice(start, i + 1);
	}
	return source.slice(start);
}

function buttonsWithoutRenderAs(file: string): string[] {
	const source = fs.readFileSync(file, "utf8");
	const missing: string[] = [];
	for (const match of source.matchAll(/<Button[\s>]/g)) {
		const tag = openingTag(source, match.index);
		if (!/\brenderAs=/.test(tag)) {
			const line = source.slice(0, match.index).split("\n").length;
			missing.push(`${file}:${line}`);
		}
	}
	return missing;
}

describe("react-bulma-components Button", () => {
	it("always sets renderAs", () => {
		const missing = listTsxFiles("src").flatMap(buttonsWithoutRenderAs);
		expect(missing).toStrictEqual([]);
	});
});
