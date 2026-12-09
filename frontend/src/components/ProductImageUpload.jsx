import { useEffect, useRef, useState } from "react";
import { ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { resolveImageUrl } from "../config/api";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const allowedExtensions = /\.(jpe?g|png|webp)$/i;
const maxSize = 5 * 1024 * 1024;

export default function ProductImageUpload({ file, onChange, onError, currentImage, required = false }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (preview?.url) return () => URL.revokeObjectURL(preview.url);
    return undefined;
  }, [preview]);

  const chooseFile = (event) => {
    const selected = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!selected) return;

    const validType = allowedTypes.has(selected.type) && allowedExtensions.test(selected.name);
    if (!validType) {
      onError("Choose a JPG, JPEG, PNG, or WEBP image.");
      return;
    }
    if (selected.size > maxSize) {
      onError("Image must be 5 MB or smaller.");
      return;
    }

    onError("");
    setPreview({ file: selected, url: URL.createObjectURL(selected) });
    onChange(selected);
  };

  const shownImage = file ? (preview?.file === file ? preview.url : "") : resolveImageUrl(currentImage);

  return (
    <div className="product-image-uploader">
      <label>Product Image{required ? " *" : ""}</label>
      <div className="product-image-upload-box">
        {shownImage ? (
          <img className="product-image-upload-preview" src={shownImage} alt={file ? "Selected product image preview" : "Current product image"} />
        ) : (
          <div className="product-image-upload-empty"><ImagePlus size={30} /><span>Image preview appears here</span></div>
        )}
        <div className="product-image-upload-controls">
          <input ref={inputRef} className="product-image-upload-input" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={chooseFile} />
          <button type="button" className="product-image-choose-button" onClick={() => inputRef.current?.click()}>
            {file ? <RotateCcw size={16} /> : <ImagePlus size={16} />}
            {file ? "Replace Image" : currentImage ? "Choose Replacement" : "Choose Image"}
          </button>
          {file && <>
            <span className="product-image-filename" title={file.name}>{file.name}</span>
            <button type="button" className="product-image-remove-button" onClick={() => { onChange(null); setPreview(null); onError(""); }}>
              <Trash2 size={15} /> Remove
            </button>
          </>}
          <small>JPG, JPEG, PNG, or WEBP · Up to 5 MB</small>
        </div>
      </div>
    </div>
  );
}
