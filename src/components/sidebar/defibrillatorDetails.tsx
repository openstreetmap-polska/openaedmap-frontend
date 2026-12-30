import {
	mdiAccountSupervisorOutline,
	mdiClockOutline,
	mdiFileImagePlusOutline,
	mdiHomeRoof,
	mdiInformationOutline,
	mdiMapMarkerOutline,
	mdiPhoneOutline,
} from "@mdi/js";
import { Icon } from "@mdi/react";
import React, { type FC, Suspense, useState } from "react";
import { Button, Card, Columns, Image } from "react-bulma-components";
import { useTranslation } from "react-i18next";
import { useAppContext } from "~/appContext";
import { backendBaseUrl } from "~/backend";
import { useLanguage } from "~/i18n";
import type { DefibrillatorData } from "~/model/defibrillatorData";
import { initialModalState, ModalType } from "~/model/modal";
import SidebarAction from "~/model/sidebarAction";
import { accessColourClass } from "./access";
import {
	CloseSidebarButton,
	CopyUrlButton,
	EditButton,
	GoogleMapsNavigationButton,
	OpenStreetMapNavigationButton,
	ViewButton,
} from "./buttons";
import DetailTextRow from "./detailTextRow";
import SpanNoData from "./spanNoData";
import { CheckDateField } from "./verificationDate";

const OpeningHoursField = React.lazy(() => import("./openingHours"));
const PhotoImageGallery = React.lazy(() => import("./photoImageGallery"));

const SimpleOpeningHoursField: FC<{ openingHours?: string }> = ({
	openingHours,
}) => {
	const { t } = useTranslation();
	return (
		<div>
			<p className="has-text-weight-light has-text-grey mb-1">
				{`${t("sidebar.opening_hours")}: `}
			</p>
			{openingHours === "24/7" ? (
				<span>
					<span className="has-text-weight-medium">
						{t("opening_hours.24_7")}
					</span>
					<sup className="pl-1 is-lowercase">
						<span className="has-text-success">
							{`• ${t("opening_hours.open")}`}
						</span>
					</sup>
				</span>
			) : (
				<SpanNoData />
			)}
		</div>
	);
};

const PhotoGallery: FC<DefibrillatorDetailsProps> = ({
	data,
	closeSidebar,
}) => {
	const { t } = useTranslation();
	const {
		authState: { auth },
		setSidebarAction,
		setModalState,
	} = useAppContext();
	const [imageError, setImageError] = useState("");

	if (data === null) return null;
	let images: Array<{ original: string; thumbnail: string }> = [];
	// Currently only one photo allowed
	if (data.photoRelativeUrl !== undefined && data.photoRelativeUrl !== null) {
		const imageUrl = backendBaseUrl + data.photoRelativeUrl;
		if (imageUrl !== imageError) {
			images = [
				{
					original: imageUrl,
					thumbnail: imageUrl,
				},
			];
		}
	}
	if (images.length > 0) {
		const renderCustomControls = () => (
			<Button
				renderAs="button"
				outlined
				inverted
				p={2}
				className="image-gallery-custom-icon"
				onClick={() => setSidebarAction(SidebarAction.reportPhoto)}
			>
				{t("photo.report")}
			</Button>
		);

		return (
			<div>
				<Suspense fallback={null}>
					<PhotoImageGallery
						images={images}
						renderCustomControls={
							data.photoId === null ? undefined : renderCustomControls
						}
						onImageError={(event: React.SyntheticEvent<HTMLImageElement>) => {
							const target = event.target as HTMLImageElement;
							setImageError(target.src);
						}}
					/>
				</Suspense>
				<hr style={{ marginTop: "0.5rem", marginBottom: "1rem" }} />
			</div>
		);
	}
	return (
		<div>
			<Button
				renderAs="button"
				mb={1}
				mt={0}
				className="is-small is-success mx-1"
				onClick={() => {
					if (auth === null || !auth.authenticated()) {
						closeSidebar();
						setModalState({
							...initialModalState,
							visible: true,
							type: ModalType.NeedToLogin,
						});
						return;
					}
					setSidebarAction(SidebarAction.uploadPhoto);
				}}
			>
				<Icon
					path={mdiFileImagePlusOutline}
					size={1}
					className="icon"
					color="#fff"
				/>
				<span>{t("photo.upload")}</span>
			</Button>
			<hr style={{ marginTop: "0.5rem", marginBottom: "1rem" }} />
		</div>
	);
};

const DefibrillatorDetails: FC<DefibrillatorDetailsProps> = (props) => {
	const { t } = useTranslation();
	const language = useLanguage();
	const { data, closeSidebar } = props;
	if (data === null) return null;
	const accessText = data.tags.access
		? ` - ${t(`access.${data.tags.access}`)}`
		: "";
	const defibrillatorLocation =
		data.tags[`defibrillator:location:${language}`] ??
		data.tags["defibrillator:location"];
	const levelText = data.tags.level
		? ` (${t("sidebar.level")}: ${data.tags.level})`
		: "";
	const indoorText = data.tags.indoor
		? t(`indoor.${data.tags.indoor}`) + levelText
		: "";
	const openingHours = data.tags.opening_hours;

	return (
		<div className="sidebar sidebar-div">
			<Card>
				<Card.Header
					shadowless
					className={`sidebar-header ${accessColourClass(data.tags.access)}`}
					alignItems="center"
				>
					<Image
						m={2}
						className="icon"
						src="/img/logo-aed.svg"
						color="white"
						alt=""
						size={48}
					/>
					<span className="is-size-5 py-2 has-text-weight-light sidebar-caption">
						{t("sidebar.caption_info") + accessText}
					</span>
					<CloseSidebarButton closeSidebarFunction={closeSidebar} />
				</Card.Header>
				<Card.Content pl={3} pr={3} mb={1} pt={2} className="content pb-0">
					<PhotoGallery data={data} closeSidebar={closeSidebar} />
					<Columns vCentered className="is-mobile">
						<Columns.Column textAlign="center" size={2}>
							<Icon
								path={mdiHomeRoof}
								size={1.15}
								className="icon"
								color="#028955"
							/>
						</Columns.Column>
						<Columns.Column className="py-1">
							<DetailTextRow text={indoorText} translationId="sidebar.indoor" />
						</Columns.Column>
					</Columns>
					<Columns vCentered className="is-mobile">
						<Columns.Column textAlign="center" size={2}>
							<Icon
								path={mdiMapMarkerOutline}
								size={1.15}
								className="icon"
								color="#028955"
							/>
						</Columns.Column>
						<Columns.Column className="py-1">
							<DetailTextRow
								text={defibrillatorLocation}
								translationId="sidebar.location"
							/>
						</Columns.Column>
					</Columns>
					<Columns vCentered className="is-mobile">
						<Columns.Column textAlign="center" size={2}>
							<Icon
								path={mdiClockOutline}
								size={1.15}
								className="icon"
								color="#028955"
							/>
						</Columns.Column>
						<Columns.Column className="py-1">
							{openingHours && openingHours !== "24/7" ? (
								<Suspense fallback={<div>Loading...</div>}>
									<OpeningHoursField
										openingHours={openingHours}
										timezoneOffsetUTCMinutes={data.timezoneOffsetUTCMinutes}
									/>
								</Suspense>
							) : (
								<SimpleOpeningHoursField openingHours={openingHours} />
							)}
						</Columns.Column>
					</Columns>
					<Columns vCentered className="is-mobile">
						<Columns.Column textAlign="center" size={2}>
							<Icon
								path={mdiPhoneOutline}
								size={1.15}
								className="icon"
								color="#028955"
							/>
						</Columns.Column>
						<Columns.Column className="py-1">
							<DetailTextRow
								text={data.tags.phone}
								translationId="sidebar.contact_number"
							/>
						</Columns.Column>
					</Columns>
					<Columns vCentered className="is-mobile">
						<Columns.Column textAlign="center" size={2}>
							<Icon
								path={mdiAccountSupervisorOutline}
								size={1.15}
								className="icon"
								color="#028955"
							/>
						</Columns.Column>
						<Columns.Column className="py-1">
							<DetailTextRow
								text={data.tags.operator}
								translationId="sidebar.operator"
							/>
						</Columns.Column>
					</Columns>
					<Columns vCentered className="is-mobile pb-0 mb-0">
						<Columns.Column textAlign="center" size={2}>
							<Icon
								path={mdiInformationOutline}
								size={1.15}
								className="icon"
								color="#028955"
							/>
						</Columns.Column>
						<Columns.Column className="py-1">
							<DetailTextRow
								text={
									data.tags[`description:${language}`] ?? data.tags.description
								}
								translationId="sidebar.description"
							/>
						</Columns.Column>
					</Columns>
					<CheckDateField check_date={data.tags.check_date} />
				</Card.Content>
				<Card.Footer>
					<Card.Footer.Item className="has-background-main-ter">
						<CopyUrlButton />
						<ViewButton osmId={data.osmId} />
						<EditButton osmId={data.osmId} />
					</Card.Footer.Item>
				</Card.Footer>
				<Card.Footer>
					<Card.Footer.Item className="has-background-main-ter">
						<OpenStreetMapNavigationButton lat={data.lat} lon={data.lon} />
						<GoogleMapsNavigationButton lat={data.lat} lon={data.lon} />
					</Card.Footer.Item>
				</Card.Footer>
			</Card>
		</div>
	);
};

interface DefibrillatorDetailsProps {
	data: DefibrillatorData | null;
	closeSidebar: () => void;
}

export default DefibrillatorDetails;
