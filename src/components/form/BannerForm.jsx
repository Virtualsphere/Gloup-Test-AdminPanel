import { useState } from "react";
import { useForm } from "react-hook-form";
import { X, Save, UploadCloud } from "lucide-react";
import { getImageUrl } from "../../utils/image";
import SelectMenu from "../common/Select";

const MAX_IMAGE_MB = 4;

// Add (several images -> one banner each) or edit (one image; picking a new
// file replaces the picture). onSubmit gets
// { files, type, appType, issub: boolean, storeId }.
const BannerForm = ({
  onSubmit,
  onCancel,
  defaultValues = {},
  partnerOptions = [],
  isEdit = false,
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm({
    defaultValues: {
      storeId: defaultValues.storeId || "",
      type: defaultValues.type || "",
      appType: defaultValues.appType || "",
      issub: defaultValues.issub ?? "",
    },
  });

  const [previewImages, setPreviewImages] = useState([]);
  const [imageError, setImageError] = useState("");
  const [loading, setLoading] = useState(false);

  const appType = watch("appType");
  const issub = watch("issub");

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = ""; // picking the same file again still fires onChange
    const tooBig = files.filter((file) => file.size > MAX_IMAGE_MB * 1024 * 1024);
    const ok = files.filter((file) => file.size <= MAX_IMAGE_MB * 1024 * 1024);

    setImageError(
      tooBig.length
        ? `${tooBig.map((file) => file.name).join(", ")} ${
            tooBig.length === 1 ? "is" : "are"
          } over ${MAX_IMAGE_MB}MB and ${tooBig.length === 1 ? "was" : "were"} left out.`
        : ""
    );
    const previews = ok.map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPreviewImages(isEdit ? previews.slice(0, 1) : previews);
  };

  const removeImage = (index) => {
    const updated = [...previewImages];
    updated.splice(index, 1);
    setPreviewImages(updated);
  };

  const onFormSubmit = async (data) => {
    if (!isEdit && previewImages.length === 0) {
      setImageError("Add at least one image.");
      return;
    }
    try {
      setLoading(true);
      await onSubmit({
        files: previewImages.map((image) => image.file),
        type: data.type,
        appType: data.appType,
        issub: data.issub === "true",
        storeId: data.storeId,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2 className="text-xl font-semibold mb-6">
        {isEdit ? "Update Banner" : "Create Banner"}
      </h2>

      <form
        onSubmit={handleSubmit(onFormSubmit)}
        className="grid grid-cols-1 md:grid-cols-2 gap-8"
      >
        {/* IMAGE UPLOAD */}
        <div className="md:col-span-2">
          <label className="text-sm font-medium text-gray-600 mb-2 block">
            {isEdit ? "Banner Image (pick a file to replace it)" : "Upload Banner Images"}
          </label>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-6 cursor-pointer hover:border-black transition">
            <UploadCloud size={28} className="text-gray-500 mb-2" />
            <span className="text-gray-600 text-sm">
              {isEdit ? "Click to choose a new image" : "Click to choose images (one banner per image)"}
            </span>
            <span className="text-xs text-gray-400">
              Max {MAX_IMAGE_MB}MB per image
            </span>

            <input
              type="file"
              multiple={!isEdit}
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
          </label>

          {/* PREVIEW */}
          <div className="grid grid-cols-3 md:grid-cols-6 gap-4 mt-4">
            {previewImages.length > 0
              ? previewImages.map((img, index) => (
                  <div
                    key={img.url}
                    className="relative group rounded-xl overflow-hidden border"
                  >
                    <img
                      src={img.url}
                      alt={img.file.name}
                      className="h-24 w-full object-cover group-hover:scale-105 transition"
                    />

                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      aria-label={`Remove ${img.file.name}`}
                      className="absolute top-1 right-1 bg-black text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))
              : (defaultValues.image || []).map((img) => (
                  <img
                    key={img}
                    src={getImageUrl(img)}
                    alt="Current banner"
                    className="h-24 w-full object-cover rounded-xl border"
                  />
                ))}
          </div>

          {imageError && (
            <p className="text-sm text-red-500 mt-2">{imageError}</p>
          )}
        </div>

        {/* APP TYPE */}
        <div>
          <label className="text-sm text-gray-600 mb-1 block">
            App Type
          </label>
          <SelectMenu
            {...register("appType", { required: "Pick where the banner shows" })}
            className={`w-full px-4 py-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-black ${
              errors.appType ? "border-red-500" : "border-gray-200"
            }`}
          >
            <option value="">Select</option>
            <option value="partner">Partner</option>
            <option value="user">User</option>
            <option value="web">Website</option>
          </SelectMenu>
          {errors.appType && (
            <p className="text-sm text-red-500 mt-1">{errors.appType.message}</p>
          )}
        </div>

        {/* TYPE */}
        {appType && (
          <div>
            <label className="text-sm text-gray-600 mb-1 block">
              Type
            </label>
            <SelectMenu
              {...register("type", {
                required: "Pick a placement",
                validate: (value, values) =>
                  value !== "sub2" || values.appType === "web" || "Section Two is only for the website",
              })}
              className={`w-full px-4 py-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-black ${
                errors.type ? "border-red-500" : "border-gray-200"
              }`}
            >
              <option value="">Select</option>
              <option value="main">Main</option>
              <option value="sub">Section One</option>
              {appType === "web" && (
                <option value="sub2">Section Two</option>
              )}
            </SelectMenu>
            {errors.type && (
              <p className="text-sm text-red-500 mt-1">{errors.type.message}</p>
            )}
          </div>
        )}

        {/* SUBSCRIPTION */}
        <div>
          <label className="text-sm text-gray-600 mb-1 block">
            Subscription Type
          </label>
          <SelectMenu
            {...register("issub", {
              required: "Pick a subscription type",
              validate: (value, values) =>
                value !== "true" || values.appType === "partner" || "Subscription banners are for the Partner app",
            })}
            className={`w-full px-4 py-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-black ${
              errors.issub ? "border-red-500" : "border-gray-200"
            }`}
          >
            <option value="">Select</option>
            {appType === "partner" && (
              <option value="true">Subscription</option>
            )}
            <option value="false">Normal</option>
          </SelectMenu>
          {errors.issub && (
            <p className="text-sm text-red-500 mt-1">{errors.issub.message}</p>
          )}
        </div>

        {/* PARTNER */}
        {issub === "true" && (
          <div>
            <label className="text-sm text-gray-600 mb-1 block">
              Partner
            </label>
            <SelectMenu
              {...register("storeId", {
                validate: (value, values) =>
                  values.issub !== "true" || Boolean(value) || "Pick the partner this banner is for",
              })}
              className={`w-full px-4 py-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-black ${
                errors.storeId ? "border-red-500" : "border-gray-200"
              }`}
            >
              <option value="">Select Partner</option>
              {partnerOptions.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.label}
                </option>
              ))}
            </SelectMenu>
            {errors.storeId && (
              <p className="text-sm text-red-500 mt-1">{errors.storeId.message}</p>
            )}
          </div>
        )}

        {/* ACTIONS */}
        <div className="md:col-span-2 flex justify-end gap-3 pt-4 border-t">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-lg border text-gray-600 hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-white transition ${
              loading ? "bg-gray-400 cursor-not-allowed" : "bg-black hover:opacity-90"
            }`}
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="white"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="white"
                    d="M4 12a8 8 0 018-8v8H4z"
                  />
                </svg>
                {isEdit ? "Updating..." : "Saving..."}
              </>
            ) : (
              <>
                <Save size={16} />
                {isEdit ? "Update" : "Save"}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BannerForm;
