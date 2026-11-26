import type {
	Feature,
	FeatureCollection,
	MultiPolygon,
	Point,
	Polygon,
} from "geojson";
import type {
	CountriesGeometriesGeoJSON,
	CountryBorderFeature,
	CountryBorderProperties,
	CountryLabelFeature,
} from "./backend";
import type { Country } from "./model/country";

export interface RenderedCountryLabelProperties {
	country_code: string;
	country_name: string;
	point_count: number;
	point_count_abbreviated: string;
}

export type CountryBordersGeoJSON = FeatureCollection<
	Polygon | MultiPolygon,
	CountryBorderProperties
>;

export type CountryLabelsGeoJSON = FeatureCollection<
	Point,
	RenderedCountryLabelProperties
>;

const float64Buffer = new ArrayBuffer(8);
const float64View = new DataView(float64Buffer);

/**
 * Formats counts >= 1000 with 1 decimal place and k/m suffix using binary64
 * ties-to-even rounding, matching the backend `abbreviate_count` SQL function.
 */
export function abbreviateCount(n: number): string {
	if (n < 1000) return String(n);
	const suffix = n >= 1_000_000 ? "m" : "k";
	const divisor = n >= 1_000_000 ? 1_000_000 : 1000;

	float64View.setFloat64(0, n / divisor, false);
	const bits = float64View.getBigUint64(0, false);
	const exponent = Number((bits >> 52n) & 0x7ffn) - 1075;
	let numerator = ((bits & 0xfffffffffffffn) + 0x10000000000000n) * 10n;
	let denominator = 1n;
	if (exponent >= 0) {
		numerator <<= BigInt(exponent);
	} else {
		denominator <<= BigInt(-exponent);
	}
	let tenths = numerator / denominator;
	const remainder = numerator % denominator;
	const doubledRemainder = remainder * 2n;
	if (
		doubledRemainder > denominator ||
		(doubledRemainder === denominator && tenths % 2n === 1n)
	) {
		tenths += 1n;
	}
	return `${tenths / 10n}.${tenths % 10n}${suffix}`;
}

export function resolveCountryName(
	names: Record<string, string>,
	lang: string,
	fallback = "",
): string {
	const upper = lang.toUpperCase();
	if (names[upper] !== undefined) return names[upper];
	if (names[lang] !== undefined) return names[lang];
	const separatorIndex = upper.search(/[-_]/);
	if (separatorIndex !== -1) {
		const base = upper.slice(0, separatorIndex);
		if (names[base] !== undefined) return names[base];
	}
	return names.default ?? fallback;
}

export function splitCountryGeometries(
	geometries: CountriesGeometriesGeoJSON,
): {
	borders: CountryBordersGeoJSON;
	labels: Array<CountryLabelFeature>;
} {
	const borderFeatures: Array<CountryBorderFeature> = [];
	const labels: Array<CountryLabelFeature> = [];

	for (const feature of geometries.features) {
		if (feature.properties.kind === "border") {
			borderFeatures.push(feature as CountryBorderFeature);
		} else if (feature.properties.kind === "label") {
			labels.push(feature as CountryLabelFeature);
		}
	}

	return {
		borders: {
			type: "FeatureCollection",
			features: borderFeatures,
		},
		labels,
	};
}

export function buildCountryLabelsGeoJSON(
	labelFeatures: Array<CountryLabelFeature>,
	countriesData: Array<Country>,
	lang: string,
): CountryLabelsGeoJSON {
	const countryByCode = new Map<string, Country>();
	for (const country of countriesData) {
		countryByCode.set(country.code, country);
	}

	const features: Array<Feature<Point, RenderedCountryLabelProperties>> =
		labelFeatures.map((feature) => {
			const code = feature.properties.country_code;
			const country = countryByCode.get(code);
			const pointCount = country?.featureCount ?? 0;
			const countryName = country
				? resolveCountryName(
						country.names,
						lang,
						feature.properties.default_name,
					)
				: feature.properties.default_name;
			return {
				type: "Feature",
				geometry: feature.geometry,
				properties: {
					country_code: code,
					country_name: countryName,
					point_count: pointCount,
					point_count_abbreviated: abbreviateCount(pointCount),
				},
			};
		});

	return {
		type: "FeatureCollection",
		features,
	};
}
