import { motion } from "framer-motion";

const ImageLightbox = ({ previewImage, setPreviewImage }) => {
    if (!previewImage) return null;

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lightbox-overlay"
            onClick={() => setPreviewImage(null)}
        >
            <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.9 }}
                className="lightbox-content"
                onClick={(e) => e.stopPropagation()}
            >
                <img src={previewImage} alt="Fullscreen preview" />
                <div className="lightbox-actions">
                    <a
                        href={previewImage}
                        download={`image-${Date.now()}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="lightbox-btn download-lightbox"
                        onClick={(e) => {
                            if (previewImage.startsWith('data:')) {
                                e.preventDefault();
                                const link = document.createElement('a');
                                link.href = previewImage;
                                link.download = `image-${Date.now()}.png`;
                                link.click();
                            }
                        }}
                    >
                        💾
                    </a>
                    <button className="lightbox-btn close-lightbox" onClick={() => setPreviewImage(null)}>✕</button>
                </div>
            </motion.div>
        </motion.div>
    );
};

export default ImageLightbox;
