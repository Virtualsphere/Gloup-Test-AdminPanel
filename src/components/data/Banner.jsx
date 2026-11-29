import { useEffect, useState } from "react";
import BannerTable from "../table/BannerTable";
import BannerForm from "../form/BannerForm";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-hot-toast";
import { Trash2 } from "lucide-react";
import {
  getActiveBannerList,
  addBanner,
  deleteBanner,
  updateBanner,
} from "../../redux/slices/bannerSlice";
import { getAllPartnersList } from "../../redux/slices/partnersSlice";

const EMPTY_FORM = {
  bannerId: null, // the banner being edited; null when adding
  storeId: "", // linked partner (subscription banners)
  image: [], // current image path(s) shown while editing
  type: "",
  appType: "",
  issub: "",
};

const Banner = ({ title }) => {
  const [data, setData] = useState([]);
  const dispatch = useDispatch();
  const [formData, setFormData] = useState(EMPTY_FORM);
  // Banner waiting for the delete confirmation.
  const [pendingDelete, setPendingDelete] = useState(null);

  // Active tab state
  const [activeTab, setActiveTab] = useState("table");

  const allActiveBanners = useSelector(
    (state) => state.allBanners.allActiveBanners
  );
  const loading = useSelector((state) => state.allBanners.loading);
  const error = useSelector((state) => state.allBanners.error);

  useEffect(() => {
    dispatch(getActiveBannerList());
    dispatch(getAllPartnersList());
  }, [dispatch]);

  useEffect(() => {
    if (allActiveBanners) {
      setData(allActiveBanners);
    }
  }, [allActiveBanners]);

  let partnerOptions = useSelector(
    (state) => state.allPartners.allPartnersList
  );
  const formattedPartnerOptions = Array.isArray(partnerOptions)
    ? partnerOptions
        .filter((partner) => partner.completion_status === "completed")
        .map((partner) => ({
          label: partner.name,
          id: partner.id,
        }))
    : [];

  const handleAddData = async (newData) => {
    const formDataToSend = new FormData();
    formDataToSend.append("store_id", newData.issub && newData.storeId ? newData.storeId : "");
    formDataToSend.append("type", newData.type);
    formDataToSend.append("place", newData.appType);
    formDataToSend.append("issub", newData.issub);

    // Several images share the key "image"; each becomes its own banner.
    (newData.files || []).forEach((file) => {
      formDataToSend.append("image", file);
    });

    const toastId = "addBanner-toast";
    const resultAction = await dispatch(addBanner(formDataToSend));
    if (addBanner.fulfilled.match(resultAction)) {
      await dispatch(getActiveBannerList());
      toast.success(resultAction.payload || "Banner added", { id: toastId });
      clearForm();
      setActiveTab("table");
    } else {
      toast.error(resultAction.payload || "Failed to add banner.", { id: toastId });
    }
  };

  const handleUpdateData = async (updatedData) => {
    const formDataToSend = new FormData();
    formDataToSend.append("id", formData.bannerId);
    formDataToSend.append("type", updatedData.type);
    formDataToSend.append("place", updatedData.appType);
    formDataToSend.append("issub", updatedData.issub);
    formDataToSend.append("store_id", updatedData.issub && updatedData.storeId ? updatedData.storeId : "");
    // Only a newly picked file replaces the picture.
    if (updatedData.files?.[0]) formDataToSend.append("image", updatedData.files[0]);

    const toastId = "updateBanner-toast";
    const resultAction = await dispatch(updateBanner(formDataToSend));
    if (updateBanner.fulfilled.match(resultAction)) {
      await dispatch(getActiveBannerList());
      toast.success(resultAction.payload || "Banner updated", { id: toastId });
      clearForm();
      setActiveTab("table");
    } else {
      toast.error(resultAction.payload || "Failed to update banner.", { id: toastId });
    }
  };

  const confirmDelete = async () => {
    const banner = pendingDelete;
    setPendingDelete(null);
    if (!banner) return;

    const toastId = "delete-toast";
    const resultAction = await dispatch(deleteBanner({ id: banner.id }));
    if (deleteBanner.fulfilled.match(resultAction)) {
      toast.success("Banner deleted", { id: toastId });
      await dispatch(getActiveBannerList());
    } else {
      toast.error(resultAction.payload || "Failed to delete.", { id: toastId });
    }
  };

  const handleEditClick = (record) => {
    setFormData({
      bannerId: record?.id ?? null,
      storeId: record?.store_id ? String(record.store_id) : "",
      image: record?.image ? [record.image] : [],
      type: record?.type || "",
      appType: record?.place || "",
      issub: record?.issub ? "true" : "false",
    });
    setActiveTab("form");
  };

  const handleAddNewClick = () => {
    clearForm();
    setActiveTab("form");
  };

  const clearForm = () => {
    setFormData(EMPTY_FORM);
  };

  const handleTabClick = (tab) => {
    setActiveTab(tab);
  };

  const editing = formData.bannerId != null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800 mb-6">{title}</h2>

        {/* Error Message */}
        {error ? (
          <div className="text-red-600 bg-red-50 border border-red-200 p-4 rounded-md mb-4">
            ⚠️ Failed to load Banner: {error}
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-10 text-gray-500">
            <svg
              className="animate-spin h-5 w-5 text-purple-500 mr-2"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v8H4z"
              />
            </svg>
            Loading Banner...
          </div>
        ) : (
          <div>
            {/* Tab Navigation */}
            <div className="flex border-b border-gray-200 mb-6">
              <button
                style={{ cursor: "pointer" }}
                className={`px-4 py-2 font-medium text-sm rounded-t-lg mr-2 ${
                  activeTab === "table"
                    ? "bg-white border border-gray-200 border-b-white text-blue-600"
                    : "bg-gray-50 border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                }`}
                onClick={() => handleTabClick("table")}
              >
                Banners
              </button>
              <button
                style={{ cursor: "pointer" }}
                className={`px-4 py-2 font-medium text-sm rounded-t-lg ${
                  activeTab === "form"
                    ? "bg-white border border-gray-200 border-b-white text-blue-600"
                    : "bg-gray-50 border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                }`}
                onClick={() => handleTabClick("form")}
              >
                {editing ? "Edit Banner" : "Add New Banner"}
              </button>
            </div>

            {/* Tab Content */}
            <div className="max-w-8xl mx-auto bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
              {activeTab === "form" ? (
                <div className="p-6">
                  <BannerForm
                    key={formData.bannerId ?? "new"}
                    defaultValues={formData}
                    isEdit={editing}
                    partnerOptions={formattedPartnerOptions}
                    onSubmit={editing ? handleUpdateData : handleAddData}
                    onCancel={() => {
                      clearForm();
                      setActiveTab("table");
                    }}
                  />
                </div>
              ) : (
                <div>
                  <div className="p-4 border-b border-gray-100">
                    <button
                      style={{ cursor: "pointer" }}
                      className="px-4 py-2 bg-black text-white rounded-lg text-sm font-medium hover:bg-black"
                      onClick={handleAddNewClick}
                    >
                      Add New Banner
                    </button>
                  </div>
                  <BannerTable
                    data={data}
                    title={title}
                    onEdit={handleEditClick}
                    onDelete={setPendingDelete}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={() => setPendingDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Delete banner"
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-red-50 text-red-600">
                <Trash2 size={20} />
              </span>
              <h3 className="text-lg font-semibold text-gray-900">Delete this banner?</h3>
              <p className="text-sm text-gray-500">
                It disappears from the apps straight away
                {pendingDelete.store_name ? ` (${pendingDelete.store_name})` : ""}.
              </p>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="w-1/2 rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="w-1/2 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Banner;
