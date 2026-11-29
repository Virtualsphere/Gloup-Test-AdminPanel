import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import moment from "moment";
import { toast } from "react-hot-toast";
import {
  AlertTriangle,
  BatteryFull,
  Bell,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock,
  Copy,
  Download,
  Eye,
  Globe,
  House,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  Scissors,
  Search,
  Signal,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  Ticket,
  Trash2,
  UploadCloud,
  User,
  Wifi,
  X,
} from "lucide-react";
import {
  addBanner,
  deleteBanner,
  duplicateBanner,
  getBannersV2,
  updateBanner,
} from "../../redux/slices/bannerSlice";
import { getAllPartnersList } from "../../redux/slices/partnersSlice";
import { downloadCsv } from "../../utils/format";
import { getImageUrl } from "../../utils/image";
import { OVERALL_FROM } from "../../utils/overall";
import { PageHeaderPortal } from "../layout/PageHeaderSlot";
import ScaledCanvas from "../v2/ScaledCanvas";
import { CARD, WRAP } from "../v2/tokens";
import { Card, Select as BaseSelect } from "../v2/ui";
import { DatePicker, DateRangePicker } from "../common/DatePicker";
import OverallButton from "../common/OverallButton";
import SelectMenu from "../common/Select";

// ---------------------------------------------------------------------------
// Banner Management V2 - the approved "Banner Management" mockup, beside the
// V1 /banner page (unchanged at its route). One page per platform tab: the
// User App, Partner App and Website banners.
//
// Data (all live):
//   /getbannersv2     every banner that isn't deleted (active + paused), with
//                     the linked salon and the admin who added it
//   /addbanner        add (one banner per uploaded image)
//   /updatebanner     edit, pause / activate, replace the picture
//   /duplicatebanner  copy (the copy starts paused)
//   /deletebanner     soft delete
// Status is worked out here: Inactive = paused by an admin; Scheduled = its
// start is still ahead; Expired = its end has passed; Active = live in the
// app now. The apps get Active banners only, ordered by Display order.
//
// "Placement" is the banner's `type`: Main, Section One and (website only)
// Section Two - the values the apps already know. The preview's phone /
// browser chrome (location, categories, nav) is sample content; only the
// banners in it are real.
// ---------------------------------------------------------------------------

// Laid out like the mockup: tabs, KPIs, filters, then the table, preview
// and details side by side, all on one screen. MIN_SCALE keeps that layout
// (scaled down) to about 920px of page width - a 1366px laptop with the
// sidebar open gets ~0.8 - and only narrower screens get the wrapped one.
const DESIGN_WIDTH = 1320;
const MIN_SCALE = 0.7;
// Narrowest canvas the wrapped layout still fits at full type size.
const MIN_WIDTH = 900;

const BLUE = "#2563EB";
const GREEN = "#16A34A";
const AMBER = "#D97706";
const RED = "#DC2626";

const PAGE_SIZE = 5;
const MAX_IMAGE_MB = 4;
const DASH = "—";

// Type scale in design px on the 1280px canvas (see ScaledCanvas before
// changing these: bigger numbers read smaller once the canvas is scaled).
const T = {
  tiny: "text-[11px]",
  xs: "text-[12px]",
  sm: "text-[13px]",
  base: "text-[14px]",
  title: "text-[15px]",
  kpi: "text-[24px]",
};

const PLATFORMS = [
  { value: "user", label: "User App (Customer)", short: "User App", icon: Smartphone },
  { value: "partner", label: "Partner App (Salon)", short: "Partner App", icon: Store },
  { value: "web", label: "Website", short: "Website", icon: Globe },
];
const PLATFORM_BY_VALUE = Object.fromEntries(PLATFORMS.map((p) => [p.value, p]));

const PLACEMENTS = {
  main: { label: "Main Banner", chip: "bg-blue-50 text-blue-600" },
  sub: { label: "Section One", chip: "bg-violet-50 text-violet-600" },
  sub2: { label: "Section Two", chip: "bg-teal-50 text-teal-600" },
};
const placementsFor = (place) => (place === "web" ? ["main", "sub", "sub2"] : ["main", "sub"]);

const STATES = {
  active: { label: "Active", dot: GREEN, chip: "bg-emerald-50 text-emerald-700" },
  scheduled: { label: "Scheduled", dot: AMBER, chip: "bg-amber-50 text-amber-700" },
  expired: { label: "Expired", dot: "#64748B", chip: "bg-slate-100 text-slate-600" },
  inactive: { label: "Inactive", dot: RED, chip: "bg-rose-50 text-rose-600" },
};

const fmtDay = (value) => (value ? moment(value).format("D MMM YYYY") : "");
const fmtDateTime = (value) => (value ? moment(value).format("D MMM YYYY, h:mm A") : DASH);

// Banners saved before `place` existed were customer banners.
const placeOf = (banner) => banner.place || "user";

const bannerState = (banner, now = Date.now()) => {
  if (banner.status !== "active") return "inactive";
  if (banner.start_date && new Date(banner.start_date).getTime() > now) return "scheduled";
  if (banner.end_date && new Date(banner.end_date).getTime() < now) return "expired";
  return "active";
};

const bannerName = (banner) => banner.name || `Banner #${banner.id}`;
const bannerSubtitle = (banner) =>
  banner.description || banner.store_name || PLACEMENTS[banner.type]?.label || "";

const scheduleText = (banner) => {
  const { start_date: start, end_date: end } = banner;
  if (start && end) return [`${fmtDay(start)} –`, fmtDay(end)];
  if (start) return ["From", fmtDay(start)];
  if (end) return ["Until", fmtDay(end)];
  return ["Always on", ""];
};

// App display order: Display order, then newest first (same as the backend).
const byAppOrder = (a, b) =>
  (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) ||
  new Date(b.date || 0) - new Date(a.date || 0) ||
  b.id - a.id;

// Does the banner's schedule touch [from, to] (YYYY-MM-DD, inclusive)?
const overlaps = (banner, from, to) => {
  const start = banner.start_date ? new Date(banner.start_date).getTime() : -Infinity;
  const end = banner.end_date ? new Date(banner.end_date).getTime() : Infinity;
  return start <= moment(to).endOf("day").valueOf() && end >= moment(from).startOf("day").valueOf();
};

const Select = (props) => <BaseSelect size={T.sm} {...props} />;

const StatusChip = ({ state }) => (
  <span
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-semibold leading-none ${T.tiny} ${STATES[state].chip}`}
  >
    <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATES[state].dot }} />
    {STATES[state].label}
  </span>
);

const PlacementChip = ({ type }) =>
  PLACEMENTS[type] ? (
    <span
      className={`inline-block whitespace-nowrap rounded-md px-2 py-1 font-semibold leading-none ${T.tiny} ${PLACEMENTS[type].chip}`}
    >
      {PLACEMENTS[type].label}
    </span>
  ) : (
    <span className={`text-slate-400 ${T.xs}`}>{DASH}</span>
  );

const BannerImage = ({ banner, className = "", onLoad }) =>
  banner?.image ? (
    <img
      src={getImageUrl(banner.image)}
      alt={bannerName(banner)}
      onLoad={onLoad}
      className={`block object-cover ${className}`}
    />
  ) : (
    <span className={`grid place-items-center bg-slate-100 text-slate-400 ${className}`}>
      <ImageIcon size={18} />
    </span>
  );

const IconButton = ({ icon: Icon, label, onClick, tone = "text-slate-500 hover:bg-slate-100" }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`grid h-7 w-7 place-items-center rounded-lg border border-[#E6E8F0] bg-white transition-colors ${tone}`}
  >
    <Icon size={14} />
  </button>
);

// ---------------------------------------------------------------------------
// App bar
// ---------------------------------------------------------------------------

const PageHeader = ({ title, onAdd }) => (
  <PageHeaderPortal>
    <div className="flex min-w-0 flex-1 items-center gap-4 pl-1 pr-4">
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-extrabold leading-tight tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="hidden truncate text-[11px] leading-tight text-slate-400 md:block">
          Create, manage and publish banners for User App, Partner App and Website.
        </p>
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm hover:opacity-90"
        style={{ background: BLUE }}
      >
        <Plus size={15} />
        <span className="hidden sm:inline">Add New Banner</span>
      </button>
    </div>
  </PageHeaderPortal>
);

// ---------------------------------------------------------------------------
// Preview: the selected banner inside a sample app / website screen.
// ---------------------------------------------------------------------------

const PhoneStatusBar = () => (
  <div className="flex items-center justify-between px-4 pt-2 text-[10px] font-semibold text-slate-900">
    <span>9:41</span>
    <span className="flex items-center gap-1">
      <Signal size={11} />
      <Wifi size={11} />
      <BatteryFull size={13} />
    </span>
  </div>
);

const SlideDots = ({ count }) => (
  <div className="mt-1.5 flex justify-center gap-1">
    {Array.from({ length: Math.min(Math.max(count, 1), 5) }, (_, i) => (
      <span
        key={i}
        className="h-1 rounded-full"
        style={{ width: i === 0 ? 10 : 4, background: i === 0 ? BLUE : "#CBD5E1" }}
      />
    ))}
  </div>
);

const SecondaryTiles = ({ banners, label, link = "View All" }) => (
  <div className="mt-3">
    <div className="mb-1.5 flex items-center justify-between">
      <span className="text-[10px] font-bold text-slate-900">{label}</span>
      <span className="text-[9px] font-semibold" style={{ color: BLUE }}>
        {link}
      </span>
    </div>
    <div className="grid grid-cols-2 gap-1.5">
      {[0, 1].map((i) =>
        banners[i] ? (
          <BannerImage key={banners[i].id} banner={banners[i]} className="aspect-[4/3] w-full rounded-lg" />
        ) : (
          <span
            key={i}
            className="grid aspect-[4/3] w-full place-items-center rounded-lg border border-dashed border-slate-200 text-[9px] text-slate-400"
          >
            No banner
          </span>
        )
      )}
    </div>
  </div>
);

const UserAppScreen = ({ hero, others, count }) => (
  <>
    <div className="flex items-center justify-between px-3 pt-2">
      <span className="flex items-center gap-1 text-[10px] font-bold text-slate-900">
        <MapPin size={11} className="text-rose-500" />
        Chennai
      </span>
      <Bell size={11} className="text-slate-600" />
    </div>
    <div className="mx-3 mt-2 flex items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1.5 text-[9px] text-slate-400">
      <Search size={10} />
      Search services or salons...
    </div>
    <div className="px-3 pt-2">
      <BannerImage banner={hero} className="aspect-[402/239] w-full rounded-xl" />
      <SlideDots count={count} />
      <div className="mt-2.5 grid grid-cols-5 gap-1 text-center">
        {[
          [Scissors, "Haircut"],
          [Sparkles, "Facial"],
          [Sun, "De-Tan"],
          [User, "Shave"],
          [Scissors, "Trim"],
        ].map(([Icon, label]) => (
          <span key={label} className="flex flex-col items-center gap-0.5">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-50 text-violet-600">
              <Icon size={12} />
            </span>
            <span className="text-[8px] text-slate-600">{label}</span>
          </span>
        ))}
      </div>
      <SecondaryTiles banners={others} label="Offers Near You" />
    </div>
    <PhoneNav items={[[House, "Home"], [Ticket, "Offers"], [CalendarCheck, "Bookings"], [User, "Profile"]]} />
  </>
);

const PartnerAppScreen = ({ hero, others, count }) => (
  <>
    <div className="flex items-center justify-between px-3 pt-2">
      <span className="text-[10px] font-bold text-slate-900">Good morning 👋</span>
      <Bell size={11} className="text-slate-600" />
    </div>
    <div className="px-3 pt-2">
      <BannerImage banner={hero} className="aspect-[402/239] w-full rounded-xl" />
      <SlideDots count={count} />
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {["Today's bookings", "Today's earnings"].map((label) => (
          <span key={label} className="rounded-lg bg-slate-50 px-2 py-1.5">
            <span className="block text-[8px] text-slate-500">{label}</span>
            <span className="block h-2.5 w-10 rounded bg-slate-200" />
          </span>
        ))}
      </div>
      <SecondaryTiles banners={others} label="For your salon" />
    </div>
    <PhoneNav items={[[House, "Home"], [CalendarCheck, "Bookings"], [Scissors, "Services"], [User, "Profile"]]} />
  </>
);

const PhoneNav = ({ items }) => (
  <div className="mt-auto flex justify-around border-t border-slate-100 px-2 pb-2 pt-1.5">
    {items.map(([Icon, label], i) => (
      <span
        key={label}
        className="flex flex-col items-center gap-0.5 text-[8px]"
        style={{ color: i === 0 ? BLUE : "#94A3B8" }}
      >
        <Icon size={12} />
        {label}
      </span>
    ))}
  </div>
);

const WebsiteScreen = ({ hero, others }) => (
  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
    <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-2.5 py-1.5">
      {["#F87171", "#FBBF24", "#34D399"].map((c) => (
        <span key={c} className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      ))}
      <span className="ml-1.5 flex-1 truncate rounded bg-white px-2 py-0.5 text-[8px] text-slate-400">gloup.in</span>
    </div>
    <div className="flex items-center justify-between px-3 py-2">
      <span className="text-[11px] font-extrabold text-slate-900">gloup</span>
      <span className="flex gap-2 text-[8px] text-slate-500">
        <span>Salons</span>
        <span>Offers</span>
        <span>Partner with us</span>
      </span>
    </div>
    <div className="px-3">
      <BannerImage banner={hero} className="aspect-[1200/420] w-full rounded-lg" />
    </div>
    <div className="px-3 pb-3">
      <SecondaryTiles banners={others} label="Featured offers" link="See all" />
    </div>
  </div>
);

const PreviewCard = ({ frame, setFrame, banner, platformBanners }) => {
  // The other live banners of the platform fill the secondary slots,
  // section banners first.
  const others = platformBanners
    .filter((b) => b.id !== banner?.id && bannerState(b) === "active")
    .sort((a, b) => (a.type === "main") - (b.type === "main") || byAppOrder(a, b));
  const count = platformBanners.filter((b) => b.type === "main" && bannerState(b) === "active").length;

  return (
    <Card className="p-3">
      <div className="flex items-center gap-2">
        <Eye size={15} className="text-slate-500" />
        <h2 className={`font-bold text-slate-900 ${T.title}`}>Banner Preview</h2>
        <span
          className={`ml-auto text-slate-400 ${T.tiny}`}
          title="The screen around the banner is sample content. Only the banners are real."
        >
          Sample screen
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-0.5 rounded-xl border border-[#E6E8F0] p-1">
        {PLATFORMS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setFrame(p.value)}
            className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-lg px-0.5 py-1 font-semibold transition-colors ${T.tiny} ${
              frame === p.value ? "text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
            style={frame === p.value ? { background: BLUE } : undefined}
          >
            <p.icon size={12} />
            {p.short}
          </button>
        ))}
      </div>

      <div className="mt-2.5 flex flex-1 items-start justify-center">
        {frame === "web" ? (
          <div className="w-full">
            <WebsiteScreen hero={banner} others={others} />
          </div>
        ) : (
          <div className="flex h-[384px] w-[200px] flex-col overflow-hidden rounded-[26px] border-[5px] border-slate-900 bg-white shadow-lg">
            <PhoneStatusBar />
            {frame === "partner" ? (
              <PartnerAppScreen hero={banner} others={others} count={count} />
            ) : (
              <UserAppScreen hero={banner} others={others} count={count} />
            )}
          </div>
        )}
      </div>
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Details of the selected banner
// ---------------------------------------------------------------------------

const DetailRow = ({ label, children }) => (
  <div className="grid grid-cols-[86px_minmax(0,1fr)] items-start gap-2">
    <dt className={`text-slate-500 ${T.xs}`}>{label}</dt>
    <dd className={`min-w-0 break-words font-medium text-slate-800 ${T.xs}`}>{children}</dd>
  </div>
);

const QuickAction = ({ icon: Icon, label, onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`flex flex-col items-center gap-1 rounded-lg px-0.5 py-1 text-center text-[10px] text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40`}
  >
    <span className="grid h-7 w-7 place-items-center rounded-lg border border-[#E6E8F0] bg-white">
      <Icon size={13} />
    </span>
    <span className="leading-tight">{label}</span>
  </button>
);

const DetailsCard = ({ banner, busy, onEdit, onDelete, onDuplicate, onToggle, onDownload, onSchedule }) => {
  const [size, setSize] = useState(null);
  useEffect(() => setSize(null), [banner?.id, banner?.image]);

  if (!banner) {
    return (
      <Card className="items-center justify-center p-6 text-center">
        <ImageIcon size={22} className="text-slate-300" />
        <p className={`mt-2 text-slate-500 ${T.sm}`}>Pick a banner to see its details.</p>
      </Card>
    );
  }

  const state = bannerState(banner);
  const platform = PLATFORM_BY_VALUE[placeOf(banner)];
  const [from, to] = scheduleText(banner);

  return (
    <Card className="p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className={`flex items-center gap-2 font-bold text-slate-900 ${T.title}`}>
          <ImageIcon size={15} className="text-slate-500" />
          Banner Details
        </h2>
        <button
          type="button"
          onClick={onEdit}
          aria-label="Edit banner"
          title="Edit banner"
          className="rounded-md p-1 text-blue-600 hover:bg-blue-50"
        >
          <Pencil size={14} />
        </button>
      </div>

      <BannerImage
        banner={banner}
        className="mt-2 aspect-[2.6/1] w-full rounded-lg border border-[#E6E8F0] wrapped:max-w-[340px]"
        onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
      />

      <dl className="mt-2 flex flex-col gap-1">
        <DetailRow label="Banner Name">{bannerName(banner)}</DetailRow>
        <DetailRow label="Platform">
          <span className="inline-flex items-center gap-1.5">
            <platform.icon size={13} className="text-blue-600" />
            {platform.short}
          </span>
        </DetailRow>
        <DetailRow label="Placement">{PLACEMENTS[banner.type]?.label || DASH}</DetailRow>
        {banner.store_name && <DetailRow label="Linked Salon">{banner.store_name}</DetailRow>}
        {placeOf(banner) === "partner" && (
          <DetailRow label="Type">{banner.issub ? "Subscription" : "Normal"}</DetailRow>
        )}
        <DetailRow label="Image Size">{size ? `${size[0]} × ${size[1]} px` : DASH}</DetailRow>
        <DetailRow label="Schedule">
          <span className="inline-flex items-start gap-1.5">
            <CalendarClock size={13} className="mt-px shrink-0 text-slate-400" />
            <span>
              {from}
              {to && <br />}
              {to}
            </span>
          </span>
        </DetailRow>
        <DetailRow label="Status">
          <StatusChip state={state} />
        </DetailRow>
        <DetailRow label="Created On">{fmtDateTime(banner.date)}</DetailRow>
        <DetailRow label="Created By">
          {banner.created_by_name ? `${banner.created_by_name} (Admin)` : DASH}
        </DetailRow>
      </dl>

      <div className="mt-2.5 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onEdit}
          className={`flex items-center justify-center gap-2 rounded-lg py-1 font-semibold text-white hover:opacity-90 ${T.xs}`}
          style={{ background: BLUE }}
        >
          <Pencil size={13} />
          Edit Banner
        </button>
        <button
          type="button"
          onClick={onDelete}
          className={`flex items-center justify-center gap-2 rounded-lg border border-rose-300 py-1 font-semibold text-rose-600 hover:bg-rose-50 ${T.xs}`}
        >
          <Trash2 size={13} />
          Delete Banner
        </button>
      </div>

      <div className="mt-2.5 border-t border-[#EEF0F6] pt-2">
        <p className={`flex items-center gap-1.5 font-bold text-slate-900 ${T.xs}`}>
          <Sparkles size={13} className="text-blue-600" />
          Quick Actions
        </p>
        <div className="mt-1 grid grid-cols-4 gap-0.5">
          <QuickAction icon={Copy} label="Duplicate" onClick={onDuplicate} disabled={busy} />
          <QuickAction icon={Download} label="Download" onClick={onDownload} disabled={!banner.image} />
          <QuickAction
            icon={Power}
            label={banner.status === "active" ? "Pause" : "Activate"}
            onClick={onToggle}
            disabled={busy}
          />
          <QuickAction icon={CalendarClock} label="Schedule" onClick={onSchedule} />
        </div>
      </div>
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Dialogs - rendered outside ScaledCanvas (a fixed overlay inside the
// transformed canvas would be positioned and scaled relative to it).
// ---------------------------------------------------------------------------

const Dialog = ({ title, subtitle, onClose, busy, children, footer, wide = false }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white p-5 shadow-xl ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => onClose()}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
        {footer && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
};

const btnGhost = "rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100";
const btnPrimary = "rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";
const fieldLabel = "mb-1 block text-xs font-semibold text-slate-600";
const fieldInput =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30";
const pickerTrigger =
  "flex w-full items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-left text-sm text-slate-800";

const toPickerValue = (value) => (value ? moment(value).format("YYYY-MM-DDTHH:mm") : "");

// Add (several images -> one banner each, all with the same settings) or
// edit one banner. `focus = "schedule"` scrolls to the schedule fields.
const BannerDialog = ({ mode, banner, platform, partners, busy, onSubmit, onClose, focus }) => {
  const editing = mode === "edit";
  const [form, setForm] = useState(() => ({
    name: banner?.name || "",
    description: banner?.description || "",
    place: banner ? placeOf(banner) : platform,
    type: banner?.type || "main",
    status: banner?.status === "inactive" ? "inactive" : "active",
    start: toPickerValue(banner?.start_date),
    end: toPickerValue(banner?.end_date),
    sortOrder: String(banner?.sort_order ?? 0),
    storeId: banner?.store_id ? String(banner.store_id) : "",
    issub: banner?.issub ? "true" : "false",
    color: banner?.color || "",
  }));
  const [files, setFiles] = useState([]);
  const [imageError, setImageError] = useState("");
  const [tried, setTried] = useState(false);
  const scheduleRef = useRef(null);

  useEffect(() => {
    if (focus === "schedule") scheduleRef.current?.scrollIntoView({ block: "center" });
  }, [focus]);
  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), [files]);

  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));
  const setPlace = (place) =>
    setForm((prev) => ({
      ...prev,
      place,
      type: placementsFor(place).includes(prev.type) ? prev.type : "main",
      issub: place === "partner" ? prev.issub : "false",
    }));

  const pickFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    const limit = MAX_IMAGE_MB * 1024 * 1024;
    const tooBig = picked.filter((f) => f.size > limit);
    setImageError(tooBig.length ? `Over ${MAX_IMAGE_MB}MB, left out: ${tooBig.map((f) => f.name).join(", ")}` : "");
    const ok = picked.filter((f) => f.size <= limit).map((file) => ({ file, url: URL.createObjectURL(file) }));
    setFiles(editing ? ok.slice(0, 1) : ok);
  };

  const errors = {};
  if (!form.name.trim()) errors.name = "Give the banner a name";
  if (!editing && files.length === 0) errors.image = "Add at least one image";
  if (form.start && form.end && form.end < form.start) errors.end = "The end is before the start";
  if (form.issub === "true" && !form.storeId) errors.storeId = "Pick the partner this banner is for";
  if (form.color && !/^#[0-9a-f]{6}$/i.test(form.color)) errors.color = "Use a colour like #1A2B3C";
  if (form.sortOrder !== "" && !Number.isInteger(Number(form.sortOrder))) errors.sortOrder = "Whole numbers only";
  const valid = Object.keys(errors).length === 0;
  const err = (key) =>
    tried && errors[key] ? <p className="mt-1 text-xs text-rose-600">{errors[key]}</p> : null;

  const submit = () => {
    setTried(true);
    if (!valid) return;
    const fd = new FormData();
    if (editing) fd.append("id", banner.id);
    fd.append("name", form.name.trim());
    fd.append("description", form.description.trim());
    fd.append("place", form.place);
    fd.append("type", form.type);
    fd.append("issub", form.place === "partner" ? form.issub : "false");
    fd.append("store_id", form.storeId);
    fd.append("start_date", form.start ? new Date(form.start).toISOString() : "");
    fd.append("end_date", form.end ? new Date(form.end).toISOString() : "");
    fd.append("sort_order", form.sortOrder || "0");
    fd.append("color", form.place === "partner" ? form.color : "");
    if (editing) fd.append("status", form.status);
    files.forEach((f) => fd.append("image", f.file));
    onSubmit(fd, files.length);
  };

  const shownImages = files.length ? files.map((f) => f.url) : banner?.image ? [getImageUrl(banner.image)] : [];

  return (
    <Dialog
      wide
      title={editing ? "Edit Banner" : "Add New Banner"}
      subtitle={
        editing
          ? bannerName(banner)
          : "Each image you add becomes its own banner with these settings."
      }
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`${btnPrimary} flex items-center gap-2`}
            style={{ background: BLUE }}
            disabled={busy || (tried && !valid)}
            onClick={submit}
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {editing ? "Save Changes" : files.length > 1 ? `Add ${files.length} Banners` : "Add Banner"}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className={fieldLabel}>{editing ? "Image (choose a file to replace it)" : "Images"}</span>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-4 text-center hover:border-blue-400">
            <UploadCloud size={22} className="text-slate-400" />
            <span className="mt-1 text-sm text-slate-600">
              {editing ? "Choose a new image" : "Choose images (one banner per image)"}
            </span>
            <span className="text-xs text-slate-400">Max {MAX_IMAGE_MB}MB each. App banners look best at 402 × 239 px.</span>
            <input type="file" accept="image/*" multiple={!editing} onChange={pickFiles} className="hidden" />
          </label>
          {shownImages.length > 0 && (
            <div className="mt-2 grid grid-cols-4 gap-2">
              {shownImages.map((src) => (
                <img key={src} src={src} alt="" className="aspect-[402/239] w-full rounded-lg border object-cover" />
              ))}
            </div>
          )}
          {imageError && <p className="mt-1 text-xs text-amber-600">{imageError}</p>}
          {err("image")}
        </div>

        <div>
          <label className={fieldLabel} htmlFor="banner-name">Banner name</label>
          <input
            id="banner-name"
            className={fieldInput}
            maxLength={120}
            value={form.name}
            onChange={(e) => set("name")(e.target.value)}
            placeholder="Haircut ₹49 Offer"
          />
          {err("name")}
        </div>
        <div>
          <label className={fieldLabel} htmlFor="banner-description">Short description</label>
          <input
            id="banner-description"
            className={fieldInput}
            maxLength={255}
            value={form.description}
            onChange={(e) => set("description")(e.target.value)}
            placeholder="High demand men's offer"
          />
        </div>

        <div className="sm:col-span-2">
          <span className={fieldLabel}>Platform</span>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-gray-200 p-1">
            {PLATFORMS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPlace(p.value)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-sm font-semibold ${
                  form.place === p.value ? "text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
                style={form.place === p.value ? { background: BLUE } : undefined}
              >
                <p.icon size={14} />
                {p.short}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className={fieldLabel}>Placement</span>
          <SelectMenu value={form.type} onChange={(e) => set("type")(e.target.value)} className={fieldInput}>
            {placementsFor(form.place).map((value) => (
              <option key={value} value={value}>
                {PLACEMENTS[value].label}
              </option>
            ))}
          </SelectMenu>
        </div>
        <div>
          <label className={fieldLabel} htmlFor="banner-order">Display order</label>
          <input
            id="banner-order"
            type="number"
            step="1"
            className={fieldInput}
            value={form.sortOrder}
            onChange={(e) => set("sortOrder")(e.target.value)}
          />
          <p className="mt-1 text-xs text-slate-400">Lower numbers show first in the app.</p>
          {err("sortOrder")}
        </div>

        <div ref={scheduleRef}>
          <span className={fieldLabel}>Starts</span>
          <DatePicker
            withTime
            clearable
            value={form.start}
            onChange={set("start")}
            placeholder="Straight away"
            className={pickerTrigger}
            ariaLabel="Start date"
          />
        </div>
        <div>
          <span className={fieldLabel}>Ends</span>
          <DatePicker
            withTime
            clearable
            value={form.end}
            min={form.start || undefined}
            onChange={set("end")}
            placeholder="No end date"
            className={pickerTrigger}
            ariaLabel="End date"
          />
          {err("end")}
        </div>

        {form.place === "partner" && (
          <div>
            <span className={fieldLabel}>Banner type</span>
            <SelectMenu value={form.issub} onChange={(e) => set("issub")(e.target.value)} className={fieldInput}>
              <option value="false">Normal</option>
              <option value="true">Subscription</option>
            </SelectMenu>
          </div>
        )}
        <div>
          <span className={fieldLabel}>
            {form.issub === "true" ? "Partner" : "Linked salon (optional)"}
          </span>
          <SelectMenu value={form.storeId} onChange={(e) => set("storeId")(e.target.value)} className={fieldInput}>
            <option value="">{form.issub === "true" ? "Select partner" : "None"}</option>
            {partners.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name}
              </option>
            ))}
          </SelectMenu>
          {err("storeId")}
        </div>
        {form.place === "partner" && (
          <div>
            <label className={fieldLabel} htmlFor="banner-color">Background colour (optional)</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick colour"
                value={/^#[0-9a-f]{6}$/i.test(form.color) ? form.color : "#ffffff"}
                onChange={(e) => set("color")(e.target.value)}
                className="h-9 w-10 shrink-0 cursor-pointer rounded border border-gray-300"
              />
              <input
                id="banner-color"
                className={fieldInput}
                value={form.color}
                placeholder="#FFFFFF"
                onChange={(e) => set("color")(e.target.value.trim())}
              />
            </div>
            {err("color")}
          </div>
        )}
        {editing && (
          <div>
            <span className={fieldLabel}>Status</span>
            <SelectMenu value={form.status} onChange={(e) => set("status")(e.target.value)} className={fieldInput}>
              <option value="active">Active (shows in its schedule)</option>
              <option value="inactive">Inactive (hidden)</option>
            </SelectMenu>
          </div>
        )}
      </div>
    </Dialog>
  );
};

const ConfirmDialog = ({ title, message, confirmLabel, busy, onConfirm, onClose }) => (
  <Dialog
    title={title}
    busy={busy}
    onClose={onClose}
    footer={
      <>
        <button type="button" className={btnGhost} onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className={`${btnPrimary} flex items-center gap-2`}
          style={{ background: RED }}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy && <Loader2 size={14} className="animate-spin" />}
          {confirmLabel}
        </button>
      </>
    }
  >
    <p className="text-sm text-slate-600">{message}</p>
  </Dialog>
);

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

const KPI_TILES = [
  { key: "total", label: "Total Banners", icon: ImageIcon, color: BLUE, bg: "bg-blue-50/70" },
  { key: "active", label: "Active", icon: CircleCheck, color: GREEN, bg: "bg-emerald-50/70" },
  { key: "scheduled", label: "Scheduled", icon: Clock, color: AMBER, bg: "bg-amber-50/70" },
  { key: "inactive", label: "Inactive", icon: CircleX, color: RED, bg: "bg-rose-50/70" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "active", label: "Active" },
  { value: "scheduled", label: "Scheduled" },
  { value: "expired", label: "Expired" },
  { value: "inactive", label: "Inactive" },
];

const BannerManagementV2 = ({ title = "Banner Management" }) => {
  const dispatch = useDispatch();
  const banners = useSelector((state) => state.allBanners.bannersV2);
  const loading = useSelector((state) => state.allBanners.v2Loading);
  const error = useSelector((state) => state.allBanners.v2Error);
  const partnerList = useSelector((state) => state.allPartners.allPartnersList);

  const [platform, setPlatform] = useState("user");
  const [frame, setFrame] = useState("user");
  const [search, setSearch] = useState("");
  const [placement, setPlacement] = useState("all");
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState(null); // { from, to } YYYY-MM-DD
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [checked, setChecked] = useState(() => new Set());
  const [menuId, setMenuId] = useState(null);
  const [dialog, setDialog] = useState(null); // { type: add|edit|delete, ... }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(getBannersV2());
    dispatch(getAllPartnersList());
  }, [dispatch]);

  // Row "more" menu closes on any outside click.
  useEffect(() => {
    if (menuId == null) return undefined;
    const close = (e) => !e.target.closest("[data-row-menu]") && setMenuId(null);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuId]);

  const partners = useMemo(
    () =>
      (Array.isArray(partnerList) ? partnerList : [])
        .filter((p) => p.completion_status === "completed")
        .map((p) => ({ id: p.id, name: p.name }))
        .sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [partnerList]
  );

  const platformBanners = useMemo(
    () => (banners || []).filter((b) => placeOf(b) === platform).sort(byAppOrder),
    [banners, platform]
  );

  const counts = useMemo(() => {
    const c = { total: platformBanners.length, active: 0, scheduled: 0, inactive: 0, expired: 0 };
    platformBanners.forEach((b) => {
      c[bannerState(b)] += 1;
    });
    return c;
  }, [platformBanners]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return platformBanners.filter((b) => {
      if (placement !== "all" && b.type !== placement) return false;
      if (status !== "all" && bannerState(b) !== status) return false;
      if (range && !overlaps(b, range.from, range.to)) return false;
      if (!term) return true;
      return [bannerName(b), b.description, b.store_name, PLACEMENTS[b.type]?.label]
        .filter(Boolean)
        .some((text) => String(text).toLowerCase().includes(term));
    });
  }, [platformBanners, search, placement, status, range]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Selected banner: the one picked, else the first row on screen.
  const selected =
    platformBanners.find((b) => b.id === selectedId) || pageRows[0] || platformBanners[0] || null;

  // Back to page 1 and a clean selection when the list changes shape.
  useEffect(() => {
    setPage(1);
    setChecked(new Set());
  }, [platform, search, placement, status, range]);

  const switchPlatform = (value) => {
    setPlatform(value);
    setFrame(value);
    setSelectedId(null);
    setPlacement("all");
  };

  const reload = () => dispatch(getBannersV2());

  // Runs one thunk per id; returns how many failed.
  const runEach = async (ids, makeAction) => {
    let failed = 0;
    for (const id of ids) {
      const result = await dispatch(makeAction(id));
      if (result.meta.requestStatus !== "fulfilled") failed += 1;
    }
    return failed;
  };

  const statusForm = (id, next) => {
    const fd = new FormData();
    fd.append("id", id);
    fd.append("status", next);
    return updateBanner(fd);
  };

  const setStatusFor = async (ids, next) => {
    setBusy(true);
    const failed = await runEach(ids, (id) => statusForm(id, next));
    setBusy(false);
    setMenuId(null);
    await reload();
    const done = ids.length - failed;
    if (done) toast.success(`${done} banner${done === 1 ? "" : "s"} ${next === "active" ? "activated" : "paused"}`, { id: "banner-v2-status" });
    if (failed) toast.error(`${failed} couldn't be updated`, { id: "banner-v2-status-error" });
    setChecked(new Set());
  };

  const duplicate = async (id) => {
    setBusy(true);
    setMenuId(null);
    const result = await dispatch(duplicateBanner(id));
    setBusy(false);
    if (duplicateBanner.fulfilled.match(result)) {
      toast.success("Copy added as Inactive", { id: "banner-v2-duplicate" });
      reload();
    } else {
      toast.error(result.payload || "Couldn't duplicate the banner", { id: "banner-v2-duplicate" });
    }
  };

  const confirmDelete = async () => {
    const ids = dialog.ids;
    setBusy(true);
    const failed = await runEach(ids, (id) => deleteBanner({ id }));
    setBusy(false);
    setDialog(null);
    setChecked(new Set());
    if (ids.includes(selectedId)) setSelectedId(null);
    await reload();
    const done = ids.length - failed;
    if (done) toast.success(`${done} banner${done === 1 ? "" : "s"} deleted`, { id: "banner-v2-delete" });
    if (failed) toast.error(`${failed} couldn't be deleted`, { id: "banner-v2-delete-error" });
  };

  const saveBanner = async (fd, fileCount) => {
    const editing = dialog.type === "edit";
    setBusy(true);
    const action = editing ? updateBanner(fd) : addBanner(fd);
    const result = await dispatch(action);
    setBusy(false);
    if (result.meta.requestStatus === "fulfilled") {
      const place = fd.get("place");
      setDialog(null);
      await reload();
      if (place && place !== platform) {
        setPlatform(place);
        setFrame(place);
      }
      if (!editing) setSelectedId(null);
      toast.success(
        editing ? "Banner saved" : `${fileCount} banner${fileCount === 1 ? "" : "s"} added`,
        { id: "banner-v2-save" }
      );
      // The add API answers 200 with this text when a subscription
      // partner is out of banner slots.
      if (!editing && /maximum/i.test(String(result.payload || ""))) {
        toast.error(result.payload, { id: "banner-v2-save" });
      }
    } else {
      toast.error(result.payload || "Couldn't save the banner", { id: "banner-v2-save" });
    }
  };

  const downloadImage = async (banner) => {
    const url = getImageUrl(banner.image);
    const filename = `${bannerName(banner).replace(/[^\w-]+/g, "_")}${(url.match(/\.\w{3,4}(?=$|\?)/) || [".jpg"])[0]}`;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(blobUrl);
    } catch {
      // The image host may not allow a direct download; open it instead.
      window.open(url, "_blank", "noopener");
    }
  };

  const exportCsv = () => {
    downloadCsv(
      `banners_${platform}_${moment().format("YYYY-MM-DD")}.csv`,
      ["#", "Name", "Description", "Platform", "Placement", "Status", "Starts", "Ends", "Display order", "Linked salon", "Subscription", "Image", "Created on", "Created by"],
      rows.map((b, i) => [
        i + 1,
        bannerName(b),
        b.description || "",
        PLATFORM_BY_VALUE[placeOf(b)].short,
        PLACEMENTS[b.type]?.label || "",
        STATES[bannerState(b)].label,
        b.start_date ? fmtDateTime(b.start_date) : "",
        b.end_date ? fmtDateTime(b.end_date) : "",
        Number(b.sort_order) || 0,
        b.store_name || "",
        b.issub ? "Yes" : "No",
        b.image ? getImageUrl(b.image) : "",
        fmtDateTime(b.date),
        b.created_by_name || "",
      ])
    );
  };

  const today = moment().format("YYYY-MM-DD");
  const overallActive = range?.from === OVERALL_FROM && range?.to === today;
  const allOnPageChecked = pageRows.length > 0 && pageRows.every((b) => checked.has(b.id));
  const toggleAllOnPage = () =>
    setChecked((prev) => {
      const next = new Set(prev);
      pageRows.forEach((b) => (allOnPageChecked ? next.delete(b.id) : next.add(b.id)));
      return next;
    });
  const toggleOne = (id) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const pageButton = (number) => (
    <button
      key={number}
      type="button"
      onClick={() => setPage(number)}
      className={`h-7 min-w-7 rounded-lg px-2 font-semibold ${T.xs} ${
        currentPage === number ? "text-white" : "text-slate-600 hover:bg-slate-50"
      }`}
      style={currentPage === number ? { background: BLUE } : undefined}
    >
      {number}
    </button>
  );
  const firstPage = Math.max(1, Math.min(currentPage - 2, pageCount - 4));
  const pageNumbers = Array.from({ length: Math.min(5, pageCount) }, (_, i) => firstPage + i);

  const checkedIds = [...checked];

  return (
    <>
      <PageHeader title={title} onAdd={() => setDialog({ type: "add" })} />

      <ScaledCanvas
        width={DESIGN_WIDTH}
        minWidth={MIN_WIDTH}
        minScale={MIN_SCALE}
        className="flex flex-col gap-2 pb-2 leading-snug"
      >
        {/* Platform tabs */}
        <div className="flex">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E6E8F0] bg-white p-1">
            {PLATFORMS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => switchPlatform(p.value)}
                className={`flex items-center justify-center gap-2 rounded-lg px-6 py-1 font-semibold transition-colors ${T.sm} ${
                  platform === p.value ? "text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
                }`}
                style={platform === p.value ? { background: BLUE } : undefined}
              >
                <p.icon size={16} />
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI tiles */}
        <div className={`grid grid-cols-4 gap-2.5 ${WRAP[4]}`}>
          {KPI_TILES.map((tile) => (
            <div key={tile.key} className={`flex items-center gap-3 rounded-xl border border-[#E6E8F0] px-4 py-2 ${tile.bg}`}>
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white"
                style={{ color: tile.color }}
              >
                <tile.icon size={19} />
              </span>
              <div className="min-w-0">
                <p className={`font-medium text-slate-600 ${T.sm}`}>{tile.label}</p>
                <p className={`font-extrabold leading-tight text-slate-900 ${T.kpi}`}>
                  {loading && !banners.length ? "–" : tile.key === "inactive" ? counts.inactive + counts.expired : counts[tile.key]}
                </p>
                {tile.key === "inactive" && counts.expired > 0 && (
                  <p className={`text-slate-500 ${T.tiny}`}>incl. {counts.expired} expired</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div className={`flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700 ${T.sm}`}>
            <AlertTriangle size={16} className="shrink-0" />
            <span className="flex-1">Couldn&apos;t load banners: {error}</span>
            <button type="button" onClick={reload} className="font-semibold underline">
              Retry
            </button>
          </div>
        )}

        {/* Filters */}
        <div className={`flex items-end gap-2.5 px-3 py-2 wrapped:flex-wrap ${CARD}`}>
          <label className="flex h-[36px] min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-[#E6E8F0] bg-white px-3">
            <Search size={15} className="shrink-0 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search banner by name, description or salon..."
              aria-label="Search banners"
              className={`w-full bg-transparent text-slate-700 placeholder:text-slate-400 focus:outline-none ${T.sm}`}
            />
          </label>
          <div className="w-[170px]">
            <p className={`mb-1 font-medium text-slate-500 ${T.tiny}`}>Placement</p>
            <Select
              value={placement}
              onChange={setPlacement}
              options={[
                { value: "all", label: "All Placement" },
                ...placementsFor(platform).map((value) => ({ value, label: PLACEMENTS[value].label })),
              ]}
            />
          </div>
          <div className="w-[150px]">
            <p className={`mb-1 font-medium text-slate-500 ${T.tiny}`}>Status</p>
            <Select value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          </div>
          <div className="w-[240px]">
            <p className={`mb-1 font-medium text-slate-500 ${T.tiny}`}>Schedule date range</p>
            <div className="flex items-center gap-1.5">
              <DateRangePicker
                from={range?.from}
                to={range?.to}
                onChange={(from, to) => setRange({ from, to })}
                maxDays={3660}
                toastId="banner-v2-range"
                ariaLabel="Schedule date range"
                placeholder="Any date"
                className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 font-medium text-slate-600 ${T.sm}`}
              >
                <CalendarClock size={14} className="shrink-0 text-slate-400" />
                <span className="truncate">
                  {range ? `${fmtDay(range.from)} – ${fmtDay(range.to)}` : "Any date"}
                </span>
              </DateRangePicker>
              {range && (
                <button
                  type="button"
                  onClick={() => setRange(null)}
                  aria-label="Clear date range"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
          <OverallButton
            active={overallActive}
            onClick={() => setRange({ from: OVERALL_FROM, to: today })}
            color={BLUE}
            look={`rounded-lg border-[#E6E8F0] bg-white px-3 py-2 font-semibold text-slate-600 hover:bg-slate-50 ${T.sm}`}
          />
          <button
            type="button"
            onClick={exportCsv}
            disabled={rows.length === 0}
            className={`ml-auto flex h-[36px] shrink-0 items-center gap-2 rounded-lg border border-[#E6E8F0] bg-white px-4 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 ${T.sm}`}
          >
            <Download size={15} />
            Export
          </button>
        </div>

        {/* Table + preview + details */}
        <div className="grid grid-cols-[minmax(0,1fr)_280px_250px] gap-2.5 wrapped:grid-cols-2 wrapped:items-start">
          <Card className="wrapped:col-span-2">
            {checked.size > 0 && (
              <div className={`flex flex-wrap items-center gap-2 border-b border-[#EEF0F6] bg-blue-50/60 px-4 py-2 ${T.xs}`}>
                <span className="font-semibold text-slate-700">{checked.size} selected</span>
                <button type="button" disabled={busy} onClick={() => setStatusFor(checkedIds, "active")} className="rounded-md px-2 py-1 font-semibold text-emerald-700 hover:bg-white">
                  Activate
                </button>
                <button type="button" disabled={busy} onClick={() => setStatusFor(checkedIds, "inactive")} className="rounded-md px-2 py-1 font-semibold text-amber-700 hover:bg-white">
                  Pause
                </button>
                <button type="button" disabled={busy} onClick={() => setDialog({ type: "delete", ids: checkedIds })} className="rounded-md px-2 py-1 font-semibold text-rose-600 hover:bg-white">
                  Delete
                </button>
                <button type="button" onClick={() => setChecked(new Set())} className="ml-auto rounded-md px-2 py-1 font-semibold text-slate-500 hover:bg-white">
                  Clear
                </button>
              </div>
            )}
            <div className="wrapped:overflow-x-auto">
              <table className="w-full table-fixed">
                <colgroup>
                  <col style={{ width: 34 }} />
                  <col style={{ width: 26 }} />
                  <col style={{ width: 124 }} />
                  <col />
                  <col style={{ width: 108 }} />
                  <col style={{ width: 98 }} />
                  <col style={{ width: 90 }} />
                  <col style={{ width: 104 }} />
                </colgroup>
                <thead>
                  <tr className={`border-b border-[#EEF0F6] bg-slate-50/60 text-left font-semibold text-slate-500 ${T.xs}`}>
                    <th className="py-2.5 pl-3">
                      <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        checked={allOnPageChecked}
                        onChange={toggleAllOnPage}
                        className="h-3.5 w-3.5 cursor-pointer accent-blue-600"
                      />
                    </th>
                    <th className="py-2.5">#</th>
                    <th className="py-2.5">Banner</th>
                    <th className="py-2.5 pl-2.5">Name</th>
                    <th className="py-2.5">Placement</th>
                    <th className="py-2.5">Schedule</th>
                    <th className="py-2.5">Status</th>
                    <th className="py-2.5 pr-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((b, i) => {
                    const [from, to] = scheduleText(b);
                    const isSelected = selected?.id === b.id;
                    return (
                      <tr
                        key={b.id}
                        onClick={() => setSelectedId(b.id)}
                        className={`cursor-pointer border-b border-[#F1F3F8] last:border-0 ${
                          isSelected ? "bg-blue-50/50" : "hover:bg-slate-50/70"
                        }`}
                      >
                        <td className={`py-2 pl-3 ${T.xs}`} onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${bannerName(b)}`}
                            checked={checked.has(b.id)}
                            onChange={() => toggleOne(b.id)}
                            className="h-3.5 w-3.5 cursor-pointer accent-blue-600"
                          />
                        </td>
                        <td className={`py-2 text-slate-500 ${T.xs}`}>{(currentPage - 1) * PAGE_SIZE + i + 1}</td>
                        <td className={`py-2 ${T.xs}`}>
                          <BannerImage banner={b} className="h-[58px] w-[116px] rounded-lg border border-[#E6E8F0]" />
                        </td>
                        <td className="min-w-0 py-2 pl-2.5 pr-2">
                          <p className={`line-clamp-2 font-semibold text-slate-900 ${T.sm}`}>{bannerName(b)}</p>
                          <p className={`line-clamp-2 text-slate-500 ${T.tiny}`}>{bannerSubtitle(b)}</p>
                        </td>
                        <td className={`py-2 ${T.xs}`}>
                          <PlacementChip type={b.type} />
                        </td>
                        <td className={`py-2 text-slate-600 ${T.xs}`}>
                          {from}
                          {to && <br />}
                          {to}
                        </td>
                        <td className={`py-2 ${T.xs}`}>
                          <StatusChip state={bannerState(b)} />
                        </td>
                        <td className={`py-2 pr-3 ${T.xs}`} onClick={(e) => e.stopPropagation()}>
                          <div className="relative flex justify-center gap-1" data-row-menu>
                            <IconButton
                              icon={Eye}
                              label="Preview"
                              onClick={() => {
                                setSelectedId(b.id);
                                setFrame(placeOf(b));
                              }}
                            />
                            <IconButton icon={Pencil} label="Edit" onClick={() => setDialog({ type: "edit", banner: b })} />
                            <IconButton
                              icon={MoreVertical}
                              label="More actions"
                              onClick={() => setMenuId(menuId === b.id ? null : b.id)}
                            />
                            {menuId === b.id && (
                              <div className={`absolute right-0 top-9 z-20 w-40 overflow-hidden rounded-xl border border-[#E6E8F0] bg-white py-1 shadow-lg ${T.xs}`}>
                                <button type="button" disabled={busy} onClick={() => duplicate(b.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50">
                                  <Copy size={13} /> Duplicate
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setStatusFor([b.id], b.status === "active" ? "inactive" : "active")}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                                >
                                  <Power size={13} /> {b.status === "active" ? "Pause" : "Activate"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuId(null);
                                    setDialog({ type: "delete", ids: [b.id] });
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 size={13} /> Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {pageRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className={`px-4 py-12 text-center text-slate-500 ${T.sm}`}>
                        {loading ? (
                          <span className="inline-flex items-center gap-2">
                            <Loader2 size={15} className="animate-spin" /> Loading banners...
                          </span>
                        ) : platformBanners.length === 0 ? (
                          <>
                            No {PLATFORM_BY_VALUE[platform].short} banners yet.{" "}
                            <button type="button" onClick={() => setDialog({ type: "add" })} className="font-semibold text-blue-600 hover:underline">
                              Add the first one
                            </button>
                          </>
                        ) : (
                          "No banners match these filters."
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className={`mt-auto flex items-center justify-between gap-3 border-t border-[#EEF0F6] px-3 py-2 text-slate-500 ${T.xs}`}>
              <span>
                {rows.length
                  ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1} to ${Math.min(currentPage * PAGE_SIZE, rows.length)} of ${rows.length} banners`
                  : "No banners"}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                </button>
                {pageNumbers.map(pageButton)}
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={currentPage === pageCount}
                  onClick={() => setPage(currentPage + 1)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </Card>

          <PreviewCard frame={frame} setFrame={setFrame} banner={selected} platformBanners={(banners || []).filter((b) => placeOf(b) === frame)} />

          <DetailsCard
            banner={selected}
            busy={busy}
            onEdit={() => selected && setDialog({ type: "edit", banner: selected })}
            onDelete={() => selected && setDialog({ type: "delete", ids: [selected.id] })}
            onDuplicate={() => selected && duplicate(selected.id)}
            onToggle={() => selected && setStatusFor([selected.id], selected.status === "active" ? "inactive" : "active")}
            onDownload={() => selected && downloadImage(selected)}
            onSchedule={() => selected && setDialog({ type: "edit", banner: selected, focus: "schedule" })}
          />
        </div>
      </ScaledCanvas>

      {(dialog?.type === "add" || dialog?.type === "edit") && (
        <BannerDialog
          mode={dialog.type}
          banner={dialog.banner}
          focus={dialog.focus}
          platform={platform}
          partners={partners}
          busy={busy}
          onSubmit={saveBanner}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.type === "delete" && (
        <ConfirmDialog
          title={dialog.ids.length === 1 ? "Delete this banner?" : `Delete ${dialog.ids.length} banners?`}
          message="Deleted banners disappear from the apps straight away and leave this list. To hide a banner for a while, pause it instead."
          confirmLabel="Delete"
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
};

export default BannerManagementV2;
