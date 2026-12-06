import { useEffect, useRef, useState } from "react";

const previewSize = 256;
const initialCrop = { horizontal: 50, vertical: 50, zoom: 1 };

export function AvatarCrop({
  file,
  saving,
  save,
  cancel,
}: {
  file: File;
  saving: boolean;
  save: (photo: File) => void;
  cancel: () => void;
}) {
  const preview = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const [crop, setCrop] = useState(initialCrop);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const photo = new Image();
    photo.onload = () => setImage(photo);
    photo.onerror = () =>
      setError("Could not open this photo. Try another image.");
    photo.src = url;
    return () => {
      photo.onload = null;
      photo.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const context = preview.current?.getContext("2d");
    if (!image || !context) return;
    const { naturalWidth, naturalHeight } = image;
    const size = Math.min(naturalWidth, naturalHeight) / crop.zoom;
    context.clearRect(0, 0, previewSize, previewSize);
    context.drawImage(
      image,
      ((naturalWidth - size) * crop.horizontal) / 100,
      ((naturalHeight - size) * crop.vertical) / 100,
      size,
      size,
      0,
      0,
      previewSize,
      previewSize,
    );
  }, [image, crop]);

  function saveCrop() {
    if (!preview.current) return;
    setError(undefined);
    setExporting(true);
    preview.current.toBlob((blob) => {
      setExporting(false);
      if (blob) save(new File([blob], "avatar.png", { type: blob.type }));
      else setError("Could not prepare this photo. Try again.");
    });
  }

  const busy = saving || exporting;
  return (
    <fieldset className="space-y-3" disabled={busy}>
      <legend className="font-medium">Crop profile photo</legend>
      {image ? (
        <div className="flex flex-wrap items-center gap-4">
          <canvas
            ref={preview}
            role="img"
            aria-label="Profile photo preview"
            width={previewSize}
            height={previewSize}
            className="size-32 rounded-full bg-secondary"
          />
          <div className="grid w-56 max-w-full gap-2">
            <label className="grid text-sm">
              Zoom
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={crop.zoom}
                onChange={(event) =>
                  setCrop({ ...crop, zoom: event.currentTarget.valueAsNumber })
                }
              />
            </label>
            <label className="grid text-sm">
              Horizontal position
              <input
                type="range"
                value={crop.horizontal}
                disabled={
                  crop.zoom === 1 && image.naturalWidth <= image.naturalHeight
                }
                onChange={(event) =>
                  setCrop({
                    ...crop,
                    horizontal: event.currentTarget.valueAsNumber,
                  })
                }
              />
            </label>
            <label className="grid text-sm">
              Vertical position
              <input
                type="range"
                value={crop.vertical}
                disabled={
                  crop.zoom === 1 && image.naturalHeight <= image.naturalWidth
                }
                onChange={(event) =>
                  setCrop({
                    ...crop,
                    vertical: event.currentTarget.valueAsNumber,
                  })
                }
              />
            </label>
          </div>
        </div>
      ) : !error ? (
        <p role="status">Opening photo…</p>
      ) : null}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="action"
          disabled={!image}
          onClick={saveCrop}
        >
          Save photo
        </button>
        {image && (
          <button
            type="button"
            className="min-h-11 rounded-md border px-3"
            onClick={() => setCrop(initialCrop)}
          >
            Reset crop
          </button>
        )}
        <button
          type="button"
          className="min-h-11 rounded-md border px-3"
          onClick={cancel}
        >
          Cancel
        </button>
      </div>
    </fieldset>
  );
}
