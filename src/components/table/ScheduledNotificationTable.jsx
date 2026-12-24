import moment from "moment";
import { Ban } from "lucide-react";

// Status of a scheduled notification, as the backend stores it.
const STATUS = {
  scheduled: { label: "Scheduled", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  sending: { label: "Sending", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  sent: { label: "Sent", cls: "bg-green-50 text-green-700 border-green-200" },
  failed: { label: "Failed", cls: "bg-red-50 text-red-700 border-red-200" },
  cancelled: { label: "Cancelled", cls: "bg-gray-100 text-gray-600 border-gray-200" },
};

const SENT_TO = { all: "All", user: "User", store: "Partner" };

const titleCase = (v) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : "-");

const ScheduledNotificationTable = ({ data = [], loading, onCancel, cancellingId }) => {
  if (loading && data.length === 0) {
    return <div className="text-center py-10 text-gray-500">Loading scheduled notifications...</div>;
  }
  if (data.length === 0) {
    return (
      <div className="text-center py-10 text-gray-500">
        No scheduled notifications. Choose "Schedule for later" in Add Notification to schedule one.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-gray-600">
          <tr>
            <th className="p-3 font-medium">Scheduled For</th>
            <th className="p-3 font-medium">Title</th>
            <th className="p-3 font-medium">Type</th>
            <th className="p-3 font-medium">Sent To</th>
            <th className="p-3 font-medium">Status</th>
            <th className="p-3 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => {
            const status = STATUS[row.status] || { label: titleCase(row.status), cls: "bg-gray-100 text-gray-600 border-gray-200" };
            const audience = [
              SENT_TO[row.sent_to] || titleCase(row.sent_to),
              row.loyalty_status ? `(${row.loyalty_status.split(",").map(titleCase).join(", ")})` : "",
            ].filter(Boolean).join(" ");
            return (
              <tr key={row.id} className="border-t border-gray-100 align-top">
                <td className="p-3 whitespace-nowrap">
                  {moment(row.scheduled_at).format("DD MMM YYYY, hh:mm A")}
                </td>
                <td className="p-3">
                  <div className="font-medium text-gray-800">{row.title}</div>
                  <div className="text-xs text-gray-500 line-clamp-2">{row.description}</div>
                </td>
                <td className="p-3">{titleCase(row.notification_type)}</td>
                <td className="p-3">{audience}</td>
                <td className="p-3">
                  <span className={`inline-block px-2 py-0.5 rounded border text-xs font-medium ${status.cls}`}>
                    {status.label}
                  </span>
                  {row.status === "sent" && row.sent_at && (
                    <div className="text-xs text-gray-500 mt-1">
                      {moment(row.sent_at).format("DD MMM, hh:mm A")}
                    </div>
                  )}
                  {row.status === "failed" && row.result_message && (
                    <div className="text-xs text-red-600 mt-1 max-w-xs">{row.result_message}</div>
                  )}
                </td>
                <td className="p-3">
                  {row.status === "scheduled" ? (
                    <button
                      type="button"
                      onClick={() => onCancel(row)}
                      disabled={cancellingId === row.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-red-200 text-red-600 rounded-md hover:bg-red-50 disabled:opacity-50"
                    >
                      <Ban size={14} />
                      Cancel
                    </button>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default ScheduledNotificationTable;
