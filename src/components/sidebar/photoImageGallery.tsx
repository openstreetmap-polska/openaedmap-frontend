import type React from "react";
import type { FC } from "react";
import ImageGallery, { type GalleryItem } from "react-image-gallery";
import "react-image-gallery/styles/image-gallery.css";

interface PhotoImageGalleryProps {
	images: GalleryItem[];
	renderCustomControls?: () => React.ReactNode;
	onImageError: (event: React.SyntheticEvent<HTMLImageElement>) => void;
}

const PhotoImageGallery: FC<PhotoImageGalleryProps> = ({
	images,
	renderCustomControls,
	onImageError,
}) => (
	<ImageGallery
		items={images}
		lazyLoad
		showPlayButton={false}
		showThumbnails={images.length > 1}
		renderCustomControls={renderCustomControls}
		onImageError={onImageError}
	/>
);

export default PhotoImageGallery;
