import { describe, expect, it } from "bun:test";
import type { CountriesGeometriesGeoJSON } from "./backend";
import {
	abbreviateCount,
	buildCountryLabelsGeoJSON,
	resolveCountryName,
	splitCountryGeometries,
} from "./countries";

describe("abbreviateCount", () => {
	it("matches backend binary64 ties-to-even rounding", () => {
		expect(abbreviateCount(0)).toBe("0");
		expect(abbreviateCount(42)).toBe("42");
		expect(abbreviateCount(999)).toBe("999");
		expect(abbreviateCount(1000)).toBe("1.0k");
		expect(abbreviateCount(1050)).toBe("1.1k");
		expect(abbreviateCount(1150)).toBe("1.1k");
		expect(abbreviateCount(1250)).toBe("1.2k");
		expect(abbreviateCount(1000000)).toBe("1.0m");
		expect(abbreviateCount(1250000)).toBe("1.2m");
	});
});

describe("resolveCountryName", () => {
	it("resolves uppercase backend keys for lowercase frontend language codes", () => {
		expect(resolveCountryName({ PL: "Polska", default: "Poland" }, "pl")).toBe(
			"Polska",
		);
		expect(resolveCountryName({ PL: "Polska", default: "Poland" }, "PL")).toBe(
			"Polska",
		);
	});

	it("falls back to base language, default, and feature fallback", () => {
		expect(
			resolveCountryName({ ZH: "波兰", default: "Poland" }, "zh-Hans"),
		).toBe("波兰");
		expect(
			resolveCountryName({ NB: "Polen", default: "Poland" }, "nb_NO"),
		).toBe("Polen");
		expect(resolveCountryName({ default: "Poland" }, "de")).toBe("Poland");
		expect(resolveCountryName({}, "de", "Fallback")).toBe("Fallback");
	});
});

describe("country geometries join", () => {
	it("splits borders and joins localized names and counts onto labels", () => {
		const geojson: CountriesGeometriesGeoJSON = {
			type: "FeatureCollection",
			features: [
				{
					type: "Feature",
					geometry: {
						type: "Polygon",
						coordinates: [
							[
								[14, 49],
								[24, 49],
								[24, 55],
								[14, 55],
								[14, 49],
							],
						],
					},
					properties: { kind: "border", country_code: "PL" },
				},
				{
					type: "Feature",
					geometry: { type: "Point", coordinates: [19, 52] },
					properties: {
						kind: "label",
						country_code: "PL",
						default_name: "Poland",
					},
				},
				{
					type: "Feature",
					geometry: { type: "Point", coordinates: [10, 51] },
					properties: {
						kind: "label",
						country_code: "DE",
						default_name: "Germany",
					},
				},
			],
		};

		const { borders, labels } = splitCountryGeometries(geojson);
		expect(borders.features).toHaveLength(1);
		expect(labels).toHaveLength(2);

		const rendered = buildCountryLabelsGeoJSON(
			labels,
			[
				{
					code: "PL",
					names: { PL: "Polska", default: "Poland" },
					featureCount: 1250,
					dataPath: "/api/v1/countries/PL.geojson",
				},
			],
			"pl",
		);

		expect(rendered.features).toHaveLength(2);
		expect(rendered.features[0].properties).toEqual({
			country_code: "PL",
			country_name: "Polska",
			point_count: 1250,
			point_count_abbreviated: "1.2k",
		});
		expect(rendered.features[1].properties).toEqual({
			country_code: "DE",
			country_name: "Germany",
			point_count: 0,
			point_count_abbreviated: "0",
		});
	});
});
