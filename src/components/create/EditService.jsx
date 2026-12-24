import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import {
  editService,
  fetchServiceCategories,
  getStoreServices,
} from "../../redux/slices/partnersSlice";
import toast from "react-hot-toast";
import SelectMenu from "../common/Select";

const EditServiceModal = ({ setShowModal, storeId, serviceId, serviceData }) => {
  const dispatch = useDispatch();
  const { serviceCategories } = useSelector((state) => state.allPartners);

  const [loading, setLoading] = useState(false);

  const [serviceName, setServiceName] = useState("");
  const [amount, setAmount] = useState("");
  const [discountedAmount, setDiscountedAmount] = useState("");
  const [fakePrice, setFakePrice] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState(0);
  const [duration, setDuration] = useState("00:00:00");
  const [serviceStatus, setServiceStatus] = useState("active");
  const [serviceCategory, setServiceCategory] = useState("");
  const [serviceFor, setServiceFor] = useState("unisex");
  const [time, setTime] = useState({ hh: "", mm: "", ss: "" });
  const [tierAmounts, setTierAmounts] = useState([]);

  const setTierCount = (count) => {
    setTierAmounts((prev) =>
      Array.from({ length: count }, (_, i) => prev[i] ?? "")
    );
  };

  // Load categories
  useEffect(() => {
    dispatch(fetchServiceCategories());
  }, [dispatch]);

  // Prefill form
  useEffect(() => {
    if (serviceData) {
      setServiceName(serviceData.service_name || "");
      setAmount(serviceData.amount || "");
      setDiscountedAmount(serviceData.discounted_amount || "");
      setFakePrice(serviceData.fake_price ?? "");
      setDescription(serviceData.description ?? "");
      setServiceStatus(serviceData.status || "active");
      setServiceCategory(serviceData.service_category || "");
      setServiceFor(serviceData.service_for || "unisex");
      setPriority(serviceData.priority || 0);
      setTierAmounts(
        Array.isArray(serviceData.tier_discounts)
          ? serviceData.tier_discounts.map((v) => String(v ?? ""))
          : []
      );

      const [hh = "00", mm = "00", ss = "00"] =
        (serviceData.duration || "00:00:00").split(":");

      setTime({ hh, mm, ss });
      setDuration(`${hh}:${mm}:${ss}`);
    }
  }, [serviceData]);

  const handleDurationChange = (field, value) => {
    const updated = { ...time, [field]: value };
    setTime(updated);

    const hh = String(updated.hh || 0).padStart(2, "0");
    const mm = String(updated.mm || 0).padStart(2, "0");
    const ss = String(updated.ss || 0).padStart(2, "0");

    setDuration(`${hh}:${mm}:${ss}`);
  };

  async function handleSubmitService(e) {
    e.preventDefault();
    setLoading(true);

    const payload = {
      id: serviceId,
      store_id: storeId,
      service_name: serviceName,
      category: serviceCategory,
      service_for: serviceFor,
      amount,
      discounted_amount: discountedAmount,
      fake_price: fakePrice || null,
      description: description.trim() || null,
      duration,
      status: serviceStatus,
      serviceFor: serviceFor,
      priority,
      tier_discounts: tierAmounts.map((v) => Number(v) || 0),
    };

    try {
      await dispatch(editService(payload)).unwrap();
      dispatch(getStoreServices({ store_id: storeId }));
      setShowModal(false);
    } catch (error) {
      console.error(error);
      toast.error(
        error?.message ||
        error ||
        "Failed to update service"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm z-50 p-4 overflow-y-auto">
      <div className="bg-white w-[500px] max-h-[90vh] overflow-y-auto p-8 rounded-2xl shadow-2xl space-y-6">

        {/* Header */}
        <div className="flex justify-between items-center sticky top-0 -mx-8 -mt-8 px-8 pt-8 pb-3 bg-white z-10">
          <h2 className="text-xl font-semibold">
            Edit Service #{serviceId}
          </h2>
          <button
            onClick={() => setShowModal(false)}
            className="p-2 rounded-full hover:bg-gray-100 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmitService} className="space-y-5">

          {/* Service Name */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-600">
              Service Name
            </label>
            <input
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg transition"
              required
            />
          </div>

          {/* Category + Priority */}
          <div className="grid grid-cols-2 gap-4">

            {/* Category */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-600">
                Category
              </label>

              <SelectMenu
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
                className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg transition"
                required
              >
                <option value="">Select Category</option>

                {serviceCategories?.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </SelectMenu>
            </div>

            {/* Priority */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-600">
                Priority
              </label>

              <SelectMenu
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg transition"
              >
                <option value={0}>No Priority</option>
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
                <option value={5}>5</option>
                <option value={6}>6</option>
              </SelectMenu>
            </div>

          </div>

          {/* Amounts */}
          {/* Amounts */}
          <div className="grid grid-cols-2 gap-4">

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-600">
                Amount
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-600">
                Default Discount
              </label>
              <input
                type="number"
                value={discountedAmount}
                onChange={(e) => setDiscountedAmount(e.target.value)}
                className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg"
              />
            </div>

          </div>

          {/* Fake Price */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-600">
              Fake Price (optional)
            </label>
            <p className="text-xs text-gray-400">
              Display-only marketing price shown to customers (e.g. an inflated "was" price). Does not affect billing.
            </p>
            <input
              type="number"
              value={fakePrice}
              onChange={(e) => setFakePrice(e.target.value)}
              className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg"
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-600">
              Description (optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Describe what this service includes"
              className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg transition resize-y"
            />
          </div>

          {/* Booking Discount Tiers */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-600">
              Booking Discount Tiers (optional)
            </label>
            <p className="text-xs text-gray-400">
              Give a different discount based on how many times a customer has booked before.
              Anyone beyond these tiers (or not logged in) gets the Default Discount above.
            </p>
            <div className="w-32">
              <label className="text-xs text-gray-500">Number of Tiers</label>
              <input
                type="number"
                min="0"
                value={tierAmounts.length}
                onChange={(e) => setTierCount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-3 py-2 rounded-lg transition"
              />
            </div>

            {tierAmounts.length > 0 && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                {tierAmounts.map((val, i) => (
                  <div key={i} className="space-y-1">
                    <label className="text-xs text-gray-500">
                      Discount for Booking {i + 1}
                    </label>
                    <input
                      type="number"
                      value={val}
                      onChange={(e) => {
                        const next = [...tierAmounts];
                        next[i] = e.target.value;
                        setTierAmounts(next);
                      }}
                      className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-3 py-2 rounded-lg transition"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Duration */}
          {/* Duration */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-600">
              Duration (HH : MM : SS)
            </label>

            <div className="flex gap-3">
              {["hh", "mm", "ss"].map((field) => (
                <input
                  key={field}
                  type="number"
                  min="0"
                  max={field === "hh" ? "23" : "59"}
                  placeholder={field.toUpperCase()}
                  value={time[field]}
                  onChange={(e) => handleDurationChange(field, e.target.value)}
                  className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-3 py-2 rounded-lg text-center"
                />
              ))}
            </div>
          </div>

          {/* Service For */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-600">
              Service For
            </label>
            <SelectMenu
              value={serviceFor}
              onChange={(e) => setServiceFor(e.target.value)}
              className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg transition"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="unisex">Unisex</option>
            </SelectMenu>
          </div>

          {/* Status */}
          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-600">
              Status
            </label>
            <SelectMenu
              value={serviceStatus}
              onChange={(e) => setServiceStatus(e.target.value)}
              className="w-full border border-gray-300 focus:border-black focus:ring-1 focus:ring-black px-4 py-2.5 rounded-lg"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectMenu>
          </div>
          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 rounded-lg font-medium transition ${loading
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-gradient-to-r from-black to-gray-800 text-white hover:opacity-90"
              }`}
          >
            {loading ? "Saving..." : "Save Changes"}
          </button>

        </form>
      </div>
    </div>
  );
};

export default EditServiceModal;