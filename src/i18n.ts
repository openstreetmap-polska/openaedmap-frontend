import i18n, { type BackendModule, type Resource } from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next, useTranslation } from "react-i18next";
import languages from "~/languages";

const isProduction = import.meta.env.VITE_ENV === "production";

if (!isProduction) {
	languages.debug = { nativeName: "--debug--" };
}
const languagesIsoCodes = Object.keys(languages);

type TranslationMap = Record<string, unknown>;

const localeLoaders = import.meta.glob<{ default: TranslationMap }>(
	"../public/locales/*/translation.json",
);

function readEmbeddedTranslations(): {
	lang: string | null;
	resources: Resource;
} {
	if (typeof document === "undefined") {
		return { lang: null, resources: {} };
	}
	const script = document.getElementById("i18n-initial");
	const lang =
		script?.dataset.lang ?? document.documentElement.getAttribute("lang");
	if (!script?.textContent || !lang) {
		return { lang: null, resources: {} };
	}
	try {
		const parsed = JSON.parse(script.textContent) as TranslationMap;
		return {
			lang,
			resources: {
				[lang]: { translation: parsed },
			},
		};
	} catch (error) {
		console.error("Failed to parse embedded translations:", error);
		return { lang: null, resources: {} };
	}
}

const { lang: embeddedLang, resources: initialResources } =
	readEmbeddedTranslations();

const viteLocaleBackend: BackendModule = {
	type: "backend",
	init() {},
	read(language, _namespace, callback) {
		const loader =
			localeLoaders[`../public/locales/${language}/translation.json`];
		if (!loader) {
			callback(
				new Error(`No translation bundle for language: ${language}`),
				null,
			);
			return;
		}
		loader()
			.then((mod) => {
				callback(null, mod.default);
			})
			.catch((error) => {
				callback(error, null);
			});
	},
};

const defaultFallback = isProduction ? ["en"] : ["debug"];

i18n
	.use(viteLocaleBackend)
	// detect user language
	// learn more: https://github.com/i18next/i18next-browser-languageDetector
	.use(LanguageDetector)
	// pass the i18n instance to react-i18next.
	.use(initReactI18next)
	// init i18next
	// for all options read: https://www.i18next.com/overview/configuration-options
	.init(
		{
			debug: !isProduction,
			supportedLngs: languagesIsoCodes,
			resources:
				Object.keys(initialResources).length > 0 ? initialResources : undefined,
			partialBundledLanguages: true,
			fallbackLng: (code: string) => {
				// Embedded production locales are already deep-merged with `en` at build
				// time, so avoid fetching `en` during initial startup.
				if (
					isProduction &&
					embeddedLang !== null &&
					code === embeddedLang &&
					initialResources[embeddedLang] !== undefined
				) {
					return [];
				}
				return defaultFallback;
			},
			interpolation: {
				escapeValue: false, // not needed for react as it escapes by default
			},
			detection: {
				order: ["localStorage", "path", "navigator", "htmlTag"],
				lookupLocalStorage: "i18nextLng",
				// cache user language
				caches: ["localStorage"],
				excludeCacheFor: ["cimode"],
			},
		},
		(err, t) => {
			if (err) return console.log("something went wrong loading", err);
			return t("key");
		},
	);

i18n.on("languageChanged", (lang: string) => {
	document.documentElement.setAttribute("lang", lang);
	const urlWithLang = `${window.location.origin}/${lang}/${window.location.search}${window.location.hash}`;
	window.history.pushState({}, "", urlWithLang);
});

function useLanguage(): string {
	const {
		i18n: { resolvedLanguage },
	} = useTranslation();
	const htmlLanguage = document.getElementsByTagName("html")[0].lang;
	return resolvedLanguage ?? htmlLanguage ?? "en";
}

export default i18n;
export { languages, languagesIsoCodes, useLanguage };
