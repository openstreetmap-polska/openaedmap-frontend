import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import path, { resolve } from "node:path";
import * as zlib from "node:zlib";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import Sitemap from "vite-plugin-sitemap";
import languages from "./src/languages.ts";

const MAPLIBRE_DIST_DIR = path.resolve(
	import.meta.dirname,
	"node_modules/maplibre-gl/dist",
);
const MAPLIBRE_WORKER_FILES = [
	"maplibre-gl-worker.mjs",
	"maplibre-gl-shared.mjs",
];
const MAPLIBRE_WORKER_COPY_FILES = [
	"maplibre-gl-worker.mjs",
	"maplibre-gl-worker.mjs.map",
	"maplibre-gl-shared.mjs",
	"maplibre-gl-shared.mjs.map",
];

const COMPRESSIBLE_EXTENSIONS = new Set([
	".html",
	".js",
	".mjs",
	".css",
	".svg",
	".json",
	".xml",
	".pbf",
	".txt",
]);
const MIN_COMPRESS_BYTES = 1024;
const MAX_COMPRESSED_RATIO = 0.95;

const computeMaplibreWorkerHash = () => {
	const hash = createHash("sha256");
	for (const file of MAPLIBRE_WORKER_FILES) {
		hash.update(fs.readFileSync(path.join(MAPLIBRE_DIST_DIR, file)));
	}
	return hash.digest("hex").slice(0, 12);
};

const readTranslations = (languageCode) => {
	// Read via an absolute path rather than a relative dynamic import: Vite 8
	// bundles the config into node_modules/.vite-temp, so relative specifiers
	// would resolve against that temp dir instead of the project root.
	return JSON.parse(
		fs.readFileSync(
			path.resolve(
				process.cwd(),
				`public/locales/${languageCode}/translation.json`,
			),
			"utf-8",
		),
	);
};

const isPlainObject = (value) =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const deepMerge = (base, override) => {
	const result = { ...base };
	for (const [key, value] of Object.entries(override)) {
		if (isPlainObject(value) && isPlainObject(result[key])) {
			result[key] = deepMerge(result[key], value);
		} else if (value !== undefined) {
			result[key] = value;
		}
	}
	return result;
};

const htmlPlugin = (env) => {
	const translationsEn = readTranslations("en");
	return {
		name: "html-transform",
		transformIndexHtml(html) {
			const currentLang = html.match(/<html lang="([a-zA-Z_-]+)"/)[1];
			let translationsTarget = {};
			if (currentLang !== "en") {
				try {
					translationsTarget = readTranslations(currentLang);
				} catch (error) {
					console.error(error);
				}
			}
			const mergedTranslations =
				currentLang === "en"
					? translationsEn
					: deepMerge(translationsEn, translationsTarget);
			const { meta_title, meta_description, website_title } =
				mergedTranslations.meta;
			const baseUrl = currentLang === "en" ? "" : `/${currentLang}/`;
			const canonicalLinks = `<link href="${env.VITE_BACKEND_API_URL}${baseUrl}" rel="canonical" />`;
			const alternateLinks = Object.keys(languages)
				.filter((lang) => lang !== currentLang)
				.map(
					(lang) =>
						`\t<link href="${env.VITE_BACKEND_API_URL}/${lang}/" rel="alternate" hreflang="${lang}" />`,
				)
				.join("\n");
			const defaultAlternateLink = `\t<link href="${env.VITE_BACKEND_API_URL}/" rel="alternate" hreflang="x-default" />`;
			const seoLinks = `${canonicalLinks}\n${alternateLinks}\n${defaultAlternateLink}`;
			const safeJson = JSON.stringify(mergedTranslations).replace(
				/</g,
				"\\u003c",
			);
			const i18nScript = `<script id="i18n-initial" data-lang="${currentLang}" type="application/json">${safeJson}</script>`;
			return html
				.replace(/<title>(.*?)<\/title>/, `<title>${website_title}</title>`)
				.replace(
					/<meta content="(.*?)" name="title">/,
					`<meta content="${meta_title}" name="title">`,
				)
				.replace(
					/<meta content="(.*?)" name="description">/,
					`<meta content="${meta_description}" name="description">`,
				)
				.replace(
					/<link href="https:\/\/openaedmap.org" rel="canonical" \/>/,
					seoLinks,
				)
				.replace(
					/<meta name="twitter:title" content="(.*)">/,
					`<meta name="twitter:title" content="${meta_title}">`,
				)
				.replace(
					/<meta property="og:title" content="(.*)">/,
					`<meta property="og:title" content="${meta_title}">`,
				)
				.replace(
					/<meta name="twitter:description" content="(.*)">/,
					`<meta name="twitter:description" content="${meta_description}">`,
				)
				.replace(
					/<meta property="og:description" content="(.*)">/,
					`<meta property="og:description" content="${meta_description}">`,
				)
				.replace("</head>", `    ${i18nScript}\n  </head>`);
		},
		buildStart() {
			const content = fs.readFileSync("index.html", "utf-8");
			for (const lang of Object.keys(languages)) {
				fs.mkdirSync(`langs/${lang}`, { recursive: true });
				const contentLang = content.replace(
					/<html lang="en"/,
					`<html lang="${lang}"`,
				);
				fs.writeFileSync(`langs/${lang}/index.html`, contentLang);
			}
		},
		writeBundle(options) {
			const outDir = options.dir ?? "build";
			for (const lang of Object.keys(languages)) {
				const targetDir = path.join(outDir, lang);
				fs.rmSync(targetDir, { recursive: true, force: true });
				fs.renameSync(path.join(outDir, "langs", lang), targetDir);
			}
			fs.rmSync(path.join(outDir, "langs"), { recursive: true, force: true });
		},
	};
};

// maplibre-gl v6 loads its web worker from `new URL(`./${name}`, import.meta.url)`
// with a dynamic name, so Vite can't statically detect it and never emits the
// worker chunk. Copy the worker and shared chunk into a content-hashed directory
// under build/assets/ so Caddy's immutable cache rule is safe across deploys,
// while preserving their relative `./maplibre-gl-shared.mjs` import.
const copyMaplibreWorkerPlugin = (workerHash) => ({
	name: "copy-maplibre-worker",
	apply: "build",
	writeBundle(options) {
		const outDir = path.join(
			options.dir ?? "build",
			"assets",
			`maplibre-${workerHash}`,
		);
		fs.mkdirSync(outDir, { recursive: true });
		for (const file of MAPLIBRE_WORKER_COPY_FILES) {
			const from = path.join(MAPLIBRE_DIST_DIR, file);
			if (fs.existsSync(from)) {
				fs.copyFileSync(from, path.join(outDir, file));
			}
		}
	},
});

const compressZstd = (buffer) => {
	if (typeof zlib.zstdCompressSync === "function") {
		return zlib.zstdCompressSync(buffer, {
			params: {
				[zlib.constants.ZSTD_c_compressionLevel]: 19,
				// RFC 9659 HTTP-safe windowLog <= 22 (4 MiB)
				[zlib.constants.ZSTD_c_windowLog]: 22,
			},
		});
	}
	return execFileSync("zstd", ["-19", "--long=22", "-q", "-c"], {
		input: buffer,
		maxBuffer: Math.max(buffer.length * 2, 16 * 1024 * 1024),
	});
};

const walkFiles = (dir) => {
	const results = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkFiles(fullPath));
		} else if (entry.isFile()) {
			results.push(fullPath);
		}
	}
	return results;
};

const precompressAndCleanupPlugin = (outDir) => ({
	name: "precompress-and-cleanup",
	apply: "build",
	closeBundle() {
		fs.rmSync(path.join(outDir, "langs"), { recursive: true, force: true });

		for (const filePath of walkFiles(outDir)) {
			const ext = path.extname(filePath).toLowerCase();
			if (!COMPRESSIBLE_EXTENSIONS.has(ext)) continue;

			const raw = fs.readFileSync(filePath);
			if (raw.length < MIN_COMPRESS_BYTES) continue;

			const threshold = Math.floor(raw.length * MAX_COMPRESSED_RATIO);

			const zst = compressZstd(raw);
			if (zst.length <= threshold) {
				fs.writeFileSync(`${filePath}.zst`, zst);
			}

			const br = zlib.brotliCompressSync(raw, {
				params: {
					[zlib.constants.BROTLI_PARAM_QUALITY]: 11,
					[zlib.constants.BROTLI_PARAM_MODE]:
						ext === ".pbf"
							? zlib.constants.BROTLI_MODE_GENERIC
							: zlib.constants.BROTLI_MODE_TEXT,
					[zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
				},
			});
			if (br.length <= threshold) {
				fs.writeFileSync(`${filePath}.br`, br);
			}

			const gz = zlib.gzipSync(raw, { level: 9 });
			if (gz.length <= threshold) {
				fs.writeFileSync(`${filePath}.gz`, gz);
			}
		}
	},
});

export default defineConfig(({ command, mode }) => {
	const env = loadEnv(mode, process.cwd(), ["VITE_", "SENTRY_"]);
	const workerHash = computeMaplibreWorkerHash();
	const workerUrl =
		command === "build"
			? `/assets/maplibre-${workerHash}/maplibre-gl-worker.mjs`
			: "";
	const outDir = resolve(import.meta.dirname, "build");

	const plugins = [
		react(),
		htmlPlugin(env),
		copyMaplibreWorkerPlugin(workerHash),
	];

	if (env.SENTRY_AUTH_TOKEN) {
		plugins.push(
			sentryVitePlugin({
				org: "sentry",
				project: "openaedmap-frontend",
				authToken: env.SENTRY_AUTH_TOKEN,
				url: "https://sentry.monicz.dev",
				telemetry: false,
				release: {
					dist: env.VITE_ENV,
					setCommits: { auto: true },
				},
			}),
		);
	}

	const isProduction =
		env.VITE_BACKEND_API_URL !== undefined &&
		!env.VITE_BACKEND_API_URL.includes("dev");
	if (isProduction) {
		plugins.push(
			Sitemap({
				outDir: "build",
				hostname: env.VITE_BACKEND_API_URL,
				exclude: ["/land"],
				dynamicRoutes: Object.keys(languages).map((lang) => `/${lang}`),
			}),
		);
	}

	plugins.push(precompressAndCleanupPlugin(outDir));

	const rollupInputs = { main: resolve(import.meta.dirname, "index.html") };
	for (const lang of Object.keys(languages)) {
		rollupInputs[lang] = resolve(
			import.meta.dirname,
			`langs/${lang}/index.html`,
		);
	}

	return {
		// https://github.com/vitejs/vite/issues/1973#issuecomment-787571499
		define: {
			"process.env": {},
			__MAPLIBRE_WORKER_URL__: JSON.stringify(workerUrl),
		},
		resolve: {
			alias: {
				"~": path.resolve(import.meta.dirname, "./src"),
			},
		},
		css: {
			preprocessorOptions: {
				scss: {
					// Bulma's SCSS still uses the deprecated Sass if() function.
					// Silence the warning until Bulma migrates to the CSS syntax.
					silenceDeprecations: ["if-function"],
				},
			},
		},
		optimizeDeps: {
			// maplibre-gl loads its own web worker as a separate chunk, which the
			// dep optimizer drops (the worker .mjs 404s). Serve it un-bundled.
			exclude: ["maplibre-gl"],
		},
		build: {
			target: "es2020",
			outDir: "build",
			chunkSizeWarningLimit: 1900,
			sourcemap: true,
			rollupOptions: {
				input: rollupInputs,
				output: {
					manualChunks(id) {
						if (!id.includes("node_modules")) return;
						if (id.includes("/maplibre-gl/") || id.includes("/@maplibre/")) {
							return "maplibre";
						}
						if (
							id.includes("/react/") ||
							id.includes("/react-dom/") ||
							id.includes("/scheduler/")
						) {
							return "react";
						}
						if (id.includes("/@sentry/")) {
							return "sentry";
						}
					},
				},
			},
		},
		plugins: plugins,
		server: {
			host: "127.0.0.1",
		},
	};
});
