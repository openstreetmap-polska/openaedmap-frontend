import type { Marker } from "maplibre-gl";
import React, { type FC, Suspense } from "react";
import type { DefibrillatorData } from "~/model/defibrillatorData";
import SidebarAction from "~/model/sidebarAction";
import "./sidebar.css";
import DefibrillatorDetails from "./sidebar/defibrillatorDetails";

const DefibrillatorEditor = React.lazy(
	() => import("./sidebar/defibrillatorEditor"),
);
const PhotoReport = React.lazy(() => import("./sidebar/photoReporter"));
const PhotoUpload = React.lazy(() => import("./sidebar/photoUploader"));

const SidebarLeft: FC<SidebarLeftProps> = (props) => {
	const {
		action,
		data,
		closeSidebar,
		visible,
		marker,
		openChangesetId,
		setOpenChangesetId,
	} = props;

	console.log("Opening left sidebar with action: ", action, " and data:", data);

	if (!visible) return null;

	switch (action) {
		case SidebarAction.init:
			return null;
		case SidebarAction.showDetails:
			return <DefibrillatorDetails data={data} closeSidebar={closeSidebar} />;
		case SidebarAction.addNode:
			if (marker === null) {
				console.error("Marker shouldn't be null");
				return null;
			}
			return (
				<Suspense fallback={null}>
					<DefibrillatorEditor
						closeSidebar={closeSidebar}
						marker={marker}
						openChangesetId={openChangesetId}
						setOpenChangesetId={setOpenChangesetId}
						data={data}
					/>
				</Suspense>
			);
		case SidebarAction.editNode:
			return (
				<Suspense fallback={null}>
					<DefibrillatorEditor
						closeSidebar={closeSidebar}
						marker={marker}
						openChangesetId={openChangesetId}
						setOpenChangesetId={setOpenChangesetId}
						data={data}
					/>
				</Suspense>
			);
		case SidebarAction.reportPhoto:
			return (
				<Suspense fallback={null}>
					<PhotoReport data={data} closeSidebar={closeSidebar} />
				</Suspense>
			);
		case SidebarAction.uploadPhoto:
			return (
				<Suspense fallback={null}>
					<PhotoUpload data={data} closeSidebar={closeSidebar} />
				</Suspense>
			);
		default:
			return null;
	}
};

interface SidebarLeftProps {
	action: SidebarAction;
	data: DefibrillatorData | null;
	closeSidebar: () => void;
	visible: boolean;
	marker: Marker | null;
	openChangesetId: string;
	setOpenChangesetId: (changesetId: string) => void;
}

export default SidebarLeft;
