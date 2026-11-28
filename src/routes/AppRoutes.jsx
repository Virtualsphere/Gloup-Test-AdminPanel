import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense } from "react";
import ErrorBoundary from "../components/common/ErrorBoundary";

// Lazy-loaded components
const DashboardPage = lazy(() =>
  import("../components/dashboard/DashboardPage")
);
const Admin = lazy(() => import("../components/data/Admin"));
const Auth = lazy(() => import("../components/auth/AuthPages"));
const AllUsers = lazy(() => import("../components/data/AllUsers"));
const UserDetails = lazy(() => import("../components/details/UserDetails"));
const Partner = lazy(() => import("../components/data/Partner"));
const PartnerDetails = lazy(() => import("../components/details/PartnerDetails"));
const CreatePartner = lazy(() => import("../components/create/CreatePartner"));
const Appointments = lazy(() => import("../components/create/Appointments"));
const Services = lazy(() => import("../components/create/Services"));
const StoreServices = lazy(() => import("../components/details/StoreServices"));
const Category = lazy(() => import("../components/data/Category"));
const Notification = lazy(() => import("../components/data/Notification"));
const Banner = lazy(() => import("../components/data/Banner"));
const Coupon = lazy(() => import("../components/data/Coupon"));
const Refund = lazy(() => import("../components/data/Refund"));
const Subscription = lazy(() => import("../components/data/Subscription"));
const Review = lazy(() => import("../components/data/Review"));
const VerifyPartner = lazy(() => import("../components/data/VerifyPartner"));
const Bookings = lazy(() => import("../components/data/Bookings"));
const BookingsByOrderDate = lazy(() => import("../components/data/BookingsByOrderDate"));
const MonthlyReportPartners = lazy(() => import("../components/data/MonthlyReportPartners"));
const MonthlyReportDetails = lazy(() => import("../components/details/MonthlyReportDetails"));
const Holidays = lazy(() => import("../components/data/Holidays"));
const BookingForm = lazy(() => import("../components/form/BookingForm"));
const PartnerSubscription = lazy(() => import("../components/data/PartnerSubscription"));
const PartnerSubscriptionForm = lazy(() => import("../components/form/PartnerSubscriptionForm"));
const Marketing = lazy(() => import("../components/create/Marketing"));
const PartnerPaymentStatusPage = lazy(() => import("../components/details/PartnerPaymentStatusPage"));
const InvoicePartners = lazy(() => import("../components/data/InvoicePartners"));
const InvoiceDetails = lazy(() => import("../components/details/InvoiceDetails"));
const PartnerManualSubscriptions = lazy(() => import("../components/data/PartnerManualSubscriptions"));
const GenderProbability = lazy(() => import("../components/data/GenderProbability"));
const CategoryDiscount = lazy(() => import("../components/data/CategoryDiscount"));
const AnalyticsIntelligence = lazy(() => import("../components/analytics/AnalyticsIntelligence"));
const AnalyticsIntelligenceV2 = lazy(() => import("../components/analytics/AnalyticsIntelligenceV2"));
const DashboardV2 = lazy(() => import("../components/dashboard/DashboardV2"));
const BookingsByOrderDateV2 = lazy(() => import("../components/data/BookingsByOrderDateV2"));
const InvoicePayoutsV2 = lazy(() => import("../components/data/InvoicePayoutsV2"));
const MonthlyReportV2 = lazy(() => import("../components/data/MonthlyReportV2"));
const PartnerSubscriptionsV2 = lazy(() => import("../components/data/PartnerSubscriptionsV2"));
const ReviewsRatingsV2 = lazy(() => import("../components/data/ReviewsRatingsV2"));
const MarketingSMSV2 = lazy(() => import("../components/create/MarketingSMSV2"));
const UsersV2 = lazy(() => import("../components/data/UsersV2"));
const BannerManagementV2 = lazy(() => import("../components/data/BannerManagementV2"));
const UserDetailsV2 = lazy(() => import("../components/details/UserDetailsV2"));
const BookingDetailsV2 = lazy(() => import("../components/details/BookingDetailsV2"));
const DeepUserInsightsV2 = lazy(() => import("../components/analytics/DeepUserInsightsV2"));
const GrowthDashboardV2 = lazy(() => import("../components/dashboard/GrowthDashboardV2"));
const ClickInteractionV2 = lazy(() => import("../components/analytics/ClickInteractionV2"));
const UserAnalyticsOverviewV2 = lazy(() => import("../components/analytics/UserAnalyticsOverviewV2"));
const ServiceIntelligenceV2 = lazy(() => import("../components/analytics/ServiceIntelligenceV2"));
const BehaviorAnalyticsV2 = lazy(() => import("../components/analytics/BehaviorAnalyticsV2"));
const UserAnalytics360V2 = lazy(() => import("../components/analytics/UserAnalytics360V2"));
const SalonHeatmapV2 = lazy(() => import("../components/analytics/SalonHeatmapV2"));
const BookingIntelligenceV2 = lazy(() => import("../components/analytics/BookingIntelligenceV2"));
const PartnerDetailsV2 = lazy(() => import("../components/details/PartnerDetailsV2"));
const EditSalonV2 = lazy(() => import("../components/details/EditSalonV2"));
const SalonCategoryIntelligenceV2 = lazy(() => import("../components/analytics/SalonCategoryIntelligenceV2"));

const AppRoutes = () => {
  const { pathname } = useLocation();

  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense
        fallback={
          <div className="text-center p-4 min-h-screen flex justify-center items-center">
            Loading...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<DashboardPage title="DashboardPage" />} />
          <Route path="/analytics-intelligence" element={<AnalyticsIntelligence title="Analytics Intelligence" />} />
          <Route path="/analytics-intelligence-v2" element={<AnalyticsIntelligenceV2 title="Analytics Intelligence V2" />} />
          <Route path="/dashboard-v2" element={<DashboardV2 title="Dashboard" />} />
          <Route path="/bookings-by-order-date-v2" element={<BookingsByOrderDateV2 title="Bookings by Order Date" />} />
          <Route path="/invoice-payouts-v2" element={<InvoicePayoutsV2 title="Invoices & Payouts" />} />
          <Route path="/monthly-report-v2" element={<MonthlyReportV2 title="Monthly Report" />} />
          <Route path="/partner-subscriptions-v2" element={<PartnerSubscriptionsV2 title="Partner Subscriptions" />} />
          <Route path="/reviews-ratings-v2" element={<ReviewsRatingsV2 title="Reviews & Ratings" />} />
          <Route path="/marketing-sms-v2" element={<MarketingSMSV2 title="Send Marketing SMS" />} />
          <Route path="/users-v2" element={<UsersV2 title="Users" />} />
          <Route path="/banner-v2" element={<BannerManagementV2 title="Banner Management" />} />
          <Route path="/user-details-v2" element={<UserDetailsV2 />} />
          <Route path="/user-details-v2/:id" element={<UserDetailsV2 />} />
          <Route path="/booking-details-v2/:id" element={<BookingDetailsV2 />} />
          {/* Its cards moved to User Analytics 360°; old links land there. */}
          <Route path="/user-analytics-v2" element={<Navigate to="/user-analytics-360-v2" replace />} />
          <Route path="/deep-user-insights-v2" element={<DeepUserInsightsV2 title="Deep User Insights" />} />
          <Route path="/growth-dashboard-v2" element={<GrowthDashboardV2 title="User Dashboard & User Behavior" />} />
          <Route path="/click-interaction-v2" element={<ClickInteractionV2 title="User Click & Interaction Analytics" />} />
          <Route path="/user-analytics-overview-v2" element={<UserAnalyticsOverviewV2 title="User Analytics" />} />
          <Route path="/service-intelligence-v2" element={<ServiceIntelligenceV2 title="Service Intelligence Dashboard" />} />
          <Route path="/behavior-analytics-v2" element={<BehaviorAnalyticsV2 title="Advanced Behavior Analytics" />} />
          <Route path="/user-analytics-360-v2" element={<UserAnalytics360V2 title="User Analytics 360°" />} />
          <Route path="/salon-heatmap-v2" element={<SalonHeatmapV2 title="Salon Analytics - Heatmap" />} />
          <Route path="/booking-intelligence-v2" element={<BookingIntelligenceV2 title="Booking Intelligence" />} />
          <Route path="/partner-details-v2" element={<PartnerDetailsV2 title="Partner Details" />} />
          <Route path="/partner-details-v2/:id" element={<PartnerDetailsV2 title="Partner Details" />} />
          <Route path="/partner-details-v2/:id/edit" element={<EditSalonV2 />} />
          <Route path="/salon-category-intelligence-v2" element={<SalonCategoryIntelligenceV2 title="Salon Category Intelligence" />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/admin" element={<Admin title="Admin" />} />
          <Route path="/allusers" element={<AllUsers title="Users"/>} />
          <Route path="/gender-probability" element={<GenderProbability title="Gender Probability"/>} />
          <Route path="/category-discount" element={<CategoryDiscount title="Category Discount"/>} />
          <Route path="/userdetails/:id" element={<UserDetails title="User Details"/>} />
          <Route path="/partner" element={<Partner title="Partner"/>} />
          <Route path="/bookings" element={<Bookings title="Bookings"/>} />
          <Route path="/bookings-by-order-date" element={<BookingsByOrderDate title="Bookings by Order Date"/>} />
          <Route path="/monthly-report" element={<MonthlyReportPartners title="Monthly Report"/>} />
          <Route path="/monthly-report/:id" element={<MonthlyReportDetails />} />
          <Route path="/holidays" element={<Holidays title="Holidays"/>} />
          <Route path="/bookings/:id" element={<BookingForm />} />
          <Route path="/partnersubscriptionplans" element={<PartnerSubscription title="Partner Subscription" />} />
          <Route path="/partnersubscription/add" element={<PartnerSubscriptionForm />} />
          <Route path="/partnersubscription/edit/:id" element={<PartnerSubscriptionForm />} />
          <Route path="/partnerdetails/:id" element={<PartnerDetails title="Partner Details"/>} />
          <Route path="/createPartner" element={<CreatePartner title="CreatePartner"/>} />
          <Route path="/verifypartner" element={<VerifyPartner title="Verify Partner"/>} />
          <Route path="/appointments" element={<Appointments title="Appointments"/>} />
          <Route path="/services" element={<Services title="Services"/>} />
          <Route path="/storeservices/:id" element={<StoreServices title="Store Services"/>} />
          <Route path="/category" element={<Category title="Category"/>} />
          <Route path="/notification" element={<Notification title="Notification"/>} />
          <Route path="/banner" element={<Banner title="Banner"/>} />
          <Route path="/marketing" element={<Marketing title="Marketing"/>} />
          <Route path="/coupon" element={<Coupon title="Coupon"/>} />
          <Route path="/refund" element={<Refund title="Refunds"/>} />
          <Route path="/subscription" element={<Subscription title="Subscription"/>} />
          <Route path="/review" element={<Review title="Review"/>} />
          <Route path="/partnersubscriptionstatus" element={<PartnerPaymentStatusPage title="Partner Subscription Status"/>} />
          <Route path="/invoice" element={<InvoicePartners title="Invoices"/>} />
          <Route path="/invoice/:id" element={<InvoiceDetails />} />
          <Route path="/partner-subscriptions" element={<PartnerManualSubscriptions title="Partner Subscriptions"/>} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

export default AppRoutes;
