import type {
	Feature,
	FeatureCollection,
	MultiPolygon,
	Point,
	Polygon,
} from "geojson";
import type { Country } from "./model/country";
import type { DefibrillatorData } from "./model/defibrillatorData";
import { fetchNodeData } from "./osm";

export const backendBaseUrl = import.meta.env.VITE_BACKEND_API_URL;

export async function fetchNodeDataFromBackend(
	nodeId: string,
): Promise<DefibrillatorData | null> {
	const url = `${backendBaseUrl}/api/v1/node/${nodeId}`;
	console.log(
		"Request object info for node with osm id:",
		nodeId,
		" via url: ",
		url,
	);
	return fetchNodeData(url);
}

interface BackendCountry {
	country_code: string;
	country_names: Record<string, string>;
	feature_count: number;
	data_path: string;
}

export interface CountryBorderProperties {
	kind: "border";
	country_code: string;
}

export interface CountryLabelProperties {
	kind: "label";
	country_code: string;
	default_name: string;
}

export type CountryBorderFeature = Feature<
	Polygon | MultiPolygon,
	CountryBorderProperties
>;

export type CountryLabelFeature = Feature<Point, CountryLabelProperties>;

export type CountryGeometryFeature = CountryBorderFeature | CountryLabelFeature;

export type CountriesGeometriesGeoJSON = FeatureCollection<
	Polygon | MultiPolygon | Point,
	CountryBorderProperties | CountryLabelProperties
>;

export async function fetchCountriesData(
	language: string,
): Promise<Array<Country> | null> {
	const url = `${backendBaseUrl}/api/v1/countries/names?language=${language.toUpperCase()}`;
	return fetch(url, { priority: "high" })
		.then((response) => {
			if (!response.ok) {
				throw new Error(`HTTP ${response.status} fetching ${url}`);
			}
			return response.json();
		})
		.then((response: Array<BackendCountry>) =>
			response.map((country: BackendCountry) => ({
				code: country.country_code,
				names: country.country_names,
				featureCount: country.feature_count,
				dataPath: country.data_path,
			})),
		)
		.catch((error) => {
			console.error("Error:", error);
			return null;
		});
}

export async function fetchCountriesGeometries(): Promise<CountriesGeometriesGeoJSON | null> {
	const url = `${backendBaseUrl}/api/v1/countries/geometries.geojson`;
	return fetch(url, { priority: "high" })
		.then((response) => {
			if (!response.ok) {
				throw new Error(`HTTP ${response.status} fetching ${url}`);
			}
			return response.json() as Promise<CountriesGeometriesGeoJSON>;
		})
		.catch((error) => {
			console.error("Error:", error);
			return null;
		});
}
