import "./styles/ClassicMobileGlass.css";
import "./styles/ClassicMobileFinancialPolish.css";
import "./styles/ClassicMobileSpecialtyPolish.css";
import "./styles/ClassicMobileCommonChrome.css";
// src/App.jsx
import React, { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import SyncAssistantLauncher from "./components/sync/SyncAssistantLauncher";
import RoleAwareMobileNav from "./components/navigation/RoleAwareMobileNav";
import MobileRouteMotion from "./components/navigation/MobileRouteMotion";
import IdentityOnboardingGate from "./components/identity/IdentityOnboardingGate";
import PlatformRoute from "./components/PlatformRoute";

import Login from "./pages/Login";
import PMCompanySetup from "./pages/PMCompanySetup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Register from "./pages/Register";
import GetStarted from "./pages/GetStarted";
import AddBusiness from "./pages/AddBusiness";
import CustomerDashboard from "./pages/CustomerDashboardResponsive";
import CustomerGames from "./pages/CustomerGames";
import CustomerPokerTable from "./pages/CustomerPokerTable";
import CustomerPokerVariantTable from "./pages/CustomerPokerVariantTable";
import CustomerJoinPokerRoom from "./pages/CustomerJoinPokerRoom";
import CustomerNewPokerGame from "./pages/CustomerNewPokerGame";
import CustomerGamesLibrary from "./pages/CustomerGamesLibrary";
import CustomerGamesHome from "./pages/CustomerGamesHome";
import CustomerCardClubRoom from "./pages/CustomerCardClubRoom";
import CustomerCardClubLiveLobby from "./pages/CustomerCardClubLiveLobby";
import CustomerFYB from "./pages/CustomerFYB";
import Customer442 from "./pages/Customer442";
import CustomerBozo from "./pages/CustomerBozo";
import CustomerManualPoker from "./pages/CustomerManualPoker";
import CustomerQueenFollower from "./pages/CustomerQueenFollower";
import CustomerCardClubs from "./pages/CustomerCardClubs";
import CustomerCardClubHub from "./pages/CustomerCardClubHub";
import CustomerNewRequest from "./pages/CustomerNewRequest";
import CustomerMarketplaceAvailability from "./pages/CustomerMarketplaceAvailability";
import CustomerSettings from "./pages/CustomerSettings";
import CustomerFinance from "./pages/CustomerFinance";
import FreelanceWorkCenter from "./pages/FreelanceWorkCenter";
import CustomerHealth from "./pages/CustomerHealth";
import CustomerForge from "./pages/CustomerForge";
import CustomerExecutiveCloset from "./pages/CustomerExecutiveCloset";
import CustomerEdge from "./pages/CustomerEdge";
import CustomerEdgeBtc15m from "./pages/CustomerEdgeBtc15m";
import CustomerPlans from "./pages/CustomerPlans";
import CustomerStore from "./pages/CustomerStore";
import CustomerTickets from "./pages/CustomerTickets";
import CustomerInvoices from "./pages/CustomerInvoices";
import CustomerFavorites from "./pages/CustomerFavorites";
import CustomerBusinessCards from "./pages/CustomerBusinessCards";
import MyConnectQR from "./pages/MyConnectQR";
import SecureWalletPilot from "./pages/SecureWalletPilot";
import CustomerBusinessCardDetail from "./pages/CustomerBusinessCardDetail";
import CustomerDiscover from "./pages/CustomerDiscover";
import CustomerWeather from "./pages/CustomerWeather";
import CustomerTraffic from "./pages/CustomerTraffic";
import CustomerTasks from "./pages/CustomerTasks";
import CustomerProjects from "./pages/CustomerProjects";
import CustomerAppointments from "./pages/CustomerAppointments";
import CustomerProfessionalDiscover from "./pages/CustomerProfessionalDiscover";
import AffiliateDashboard from "./pages/AffiliateDashboard";
import DayTradingFutures from "./pages/DayTradingFutures";

import SboDashboard from "./pages/SboDashboard";
import SboGrowth from "./pages/SboGrowth";
import SboZipLeaderboard from "./pages/SboZipLeaderboard";
import SboSettings from "./pages/SboSettings";
import SboSettingsHub from "./pages/SboSettingsHub";
import SboCatalog from "./pages/SboCatalog";
import BusinessInternalTicketCreator from "./pages/BusinessInternalTicketCreator";
import SboCustomers from "./pages/sbo/SboCustomers";
import BusinessQuickIntake from "./pages/sbo/BusinessQuickIntake";
import CustomerBusinessConnect from "./pages/CustomerBusinessConnect";
import BusinessCustomerImport from "./pages/sbo/BusinessCustomerImport";
import BusinessPilotTest from "./pages/sbo/BusinessPilotTest";
import BusinessTechBoard from "./pages/sbo/BusinessTechBoard";
import SboLeads from "./pages/sbo/SboLeads";
import LeadsOnlyPreview from "./pages/LeadsOnlyPreview";
import SboReports from "./pages/sbo/SboReports";
import SboFinance from "./pages/sbo/SboFinance";
import BusinessFinanceIntelligence from "./pages/sbo/BusinessFinanceIntelligence";
import SboInvoices from "./pages/sbo/SboInvoices";
import SboBillingAutomation from "./pages/sbo/SboBillingAutomation";
import SboPartners from "./pages/sbo/SboPartners";
import PartnerJoin from "./pages/PartnerJoin";
import PartnerFreeWorkspace from "./pages/PartnerFreeWorkspace";
import SboAppointments from "./pages/sbo/SboAppointments";
import SboPracticeSettings from "./pages/sbo/SboPracticeSettings";
import SboSchedulingAutomation from "./pages/sbo/SboSchedulingAutomation";
import SboWorkforceSettings from "./pages/sbo/SboWorkforceSettings";
import SboDispatch from "./pages/sbo/SboDispatch";

import PlatformDashboard from "./pages/PlatformDashboard";
import PlatformSupportRequests from "./pages/platform/PlatformSupportRequests";
import TeamInvites from "./pages/TeamInvites";
import Upgrade from "./pages/Upgrade";











import Household from "./pages/Household";
import UserProfile from "./pages/UserProfile";
import IdentitySettings from "./pages/IdentitySettings";
import TicketsBoard from "./pages/TicketsBoard";
import TicketDetail from "./pages/TicketDetail";
import CalendarPage from "./pages/CalendarPage";
import InboxPage from "./pages/InboxPage";
import PropertyManagerDashboard from "./pages/PropertyManagerDashboard";
import PropertyManagerCalendar from "./pages/PropertyManagerCalendar";
import PMEmployees from "./pages/PMEmployees";
import PMStaffDashboard from "./pages/PMStaffDashboard";
import PMTeamOwner from "./pages/PMTeamOwner";
import PMInvestorManagement from "./pages/PMInvestorManagement";
import PMInvestorPortfolio from "./pages/PMInvestorPortfolio";
import PMPropertyDetail from "./pages/PMPropertyDetail";
import PMPropertyCreate from "./pages/PMPropertyCreate";
import PMWorkOrders from "./pages/PMWorkOrders";
import PMHandoffWizard from "./pages/PMHandoffWizard";
import PMDocumentCoordination from "./pages/PMDocumentCoordination";
import PMRentIncrease from "./pages/PMRentIncrease";
import PMRentCorrection from "./pages/PMRentCorrection";
import PMCollectionSetup from "./pages/PMCollectionSetup";
import PMLeaseBuilder from "./pages/PMLeaseBuilder";
import PMOnboardingHub from "./pages/PMOnboardingHub";
import PMLeads from "./pages/PMLeads";
import PMLeadAddons from "./pages/PMLeadAddons";
import PMApplicationForm from "./pages/PMApplicationForm";
import PMPropertiesIndex from "./pages/PMPropertiesIndex";
import PMTenantsIndex from "./pages/PMTenantsIndex";
import PMPayments from "./pages/PMPayments";
import EmployeeInvite from "./pages/EmployeeInvite";
import EmployeeRoleDashboard from "./pages/EmployeeRoleDashboard";
import TenantDashboard from "./pages/TenantDashboard";
import TenantStatementPage from "./pages/TenantStatementPage";
import TenantAcceptInvite from "./pages/TenantAcceptInvite";
import TenantSettings from "./pages/TenantSettings";
import InvestorDashboard from "./pages/InvestorDashboard";
import InvestorAcceptInvite from "./pages/InvestorAcceptInvite";
import InvestorSettings from "./pages/InvestorSettings";
import Support from "./pages/Support";
import Newsfeed from "./pages/Newsfeed";
import PmSettings from "./pages/PmSettings";
import EmployeeSettings from "./pages/EmployeeSettings";
import CashFeeInvoices from "./pages/CashFeeInvoices";
import SettingsHub from "./pages/SettingsHub";
import LearningCenter from "./pages/LearningCenter";
import SyncAssistant from "./pages/SyncAssistant";
import SyncAssistPilot from "./pages/SyncAssistPilot";
import AIEmployeeMarketplace from "./pages/AIEmployeeMarketplace";
import AIAssignments from "./pages/AIAssignments";
import SyncAssistEmployeeDashboard from "./pages/SyncAssistEmployeeDashboard";
import SyncAssistCommunications from "./pages/SyncAssistCommunications";
import SyncAssistGrowth from "./pages/SyncAssistGrowth";
import SyncAssistDaily from "./pages/SyncAssistDaily";
import SyncAssistChiefOfStaff from "./pages/SyncAssistChiefOfStaff";
import SyncAssistEmail from "./pages/SyncAssistEmail";
import SyncHistory from "./pages/SyncHistory";
import SyncVoiceDemo from "./pages/SyncVoiceDemo";
import PrivateShowcase from "./pages/PrivateShowcase";

const PrivateVisionBoard = lazy(() => import("./pages/PrivateVisionBoard"));
const PrivateCommandCenter = lazy(() => import("./pages/PrivateCommandCenter"));
const ConnectSportsBridge = lazy(() => import("./pages/ConnectSportsBridge"));
const SportsHub = lazy(() => import("./pages/SportsHub"));
const SportsTeamDashboard = lazy(() => import("./pages/SportsTeamDashboard"));
const Softball = lazy(() => import("./pages/Softball"));
const SoftballGameDayAdvanced = lazy(() => import("./pages/SoftballGameDayAdvanced"));
const PublicGameCast = lazy(() => import("./pages/PublicGameCast"));
const SportsCommissionerDashboard = lazy(() => import("./pages/SportsCommissionerDashboard"));
const SportsInviteLanding = lazy(() => import("./pages/SportsInviteLanding"));
const SportsTeamInviteLanding = lazy(() => import("./pages/SportsTeamInviteLanding"));
const SocialGroupInviteLanding = lazy(() => import("./pages/SocialGroupInviteLanding"));
const SocialGroupFanLanding = lazy(() => import("./pages/SocialGroupFanLanding"));
const SocialEventDetail = lazy(() => import("./pages/SocialEventDetail"));
const SocialGroupDashboard = lazy(() => import("./pages/SocialGroupDashboard"));

function RouteLoading() {
  return <div className="sw-route-loading" role="status" aria-live="polite"><img className="sw-route-loading-logo" src="/brands/syncworks-metallic-s-desktop.webp" alt="" /><span className="sw-route-loading-spinner" aria-hidden="true" /><strong>SYNCWORKS</strong><small>Opening your workspace…</small></div>
}


export default function App() {
  return (
    <div className="sw-autoglow">
      <Suspense fallback={<RouteLoading />}>
      <MobileRouteMotion>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/partner/join" element={<PartnerJoin />} />
        <Route path="/partner/workspace" element={<ProtectedRoute><PartnerFreeWorkspace /></ProtectedRoute>} />
        <Route path="/customer/connect" element={<CustomerBusinessConnect />} />
        <Route path="/get-started" element={<GetStarted />} />
        <Route path="/onboarding/business" element={<ProtectedRoute><AddBusiness /></ProtectedRoute>} />
        <Route path="/onboarding/property-management" element={<ProtectedRoute><PMCompanySetup /></ProtectedRoute>} />
        <Route path="/gamecast/:token" element={<PublicGameCast />} />
        <Route path="/sports/invite/:token" element={<SportsInviteLanding />} />
        <Route path="/sports/team-invite/:token" element={<SportsTeamInviteLanding />} />
        <Route path="/social/invite/:token" element={<SocialGroupInviteLanding />} />
        <Route path="/social/fan/:token" element={<SocialGroupFanLanding />} />
        <Route path="/employee/invite" element={<EmployeeInvite />} />
        <Route path="/accept-invite" element={<EmployeeInvite />} />
        <Route path="/platform" element={<PlatformRoute><PlatformDashboard /></PlatformRoute>} />
        <Route path="/private" element={<ProtectedRoute><PrivateShowcase /></ProtectedRoute>} />
        <Route path="/god-mode" element={<Navigate to="/platform" replace />} />
        <Route path="/platform/support" element={<PlatformRoute><PlatformSupportRequests /></PlatformRoute>} />
        <Route path="/support" element={<ProtectedRoute><Support /></ProtectedRoute>} />
        <Route path="/sync" element={<ProtectedRoute><SyncAssistant /></ProtectedRoute>} />
        <Route path="/sync/assist" element={<ProtectedRoute><SyncAssistPilot /></ProtectedRoute>} />
        <Route path="/sync/assist/employees" element={<ProtectedRoute><AIEmployeeMarketplace /></ProtectedRoute>} />
        <Route path="/sync/assist/assignments" element={<ProtectedRoute><AIAssignments /></ProtectedRoute>} />
        <Route path="/sync/assist/employee/:employeeId" element={<ProtectedRoute><SyncAssistEmployeeDashboard /></ProtectedRoute>} />
        <Route path="/sync/assist/communications" element={<ProtectedRoute><SyncAssistCommunications /></ProtectedRoute>} />
        <Route path="/sync/assist/growth" element={<ProtectedRoute><SyncAssistGrowth /></ProtectedRoute>} />
        <Route path="/sync/assist/daily" element={<ProtectedRoute><SyncAssistDaily /></ProtectedRoute>} />
        <Route path="/sync/assist/chief" element={<ProtectedRoute><SyncAssistChiefOfStaff /></ProtectedRoute>} />
        <Route path="/sync/assist/email" element={<ProtectedRoute><SyncAssistEmail /></ProtectedRoute>} />
        <Route path="/sync/history" element={<ProtectedRoute><SyncHistory /></ProtectedRoute>} />
        <Route path="/sync/voice" element={<ProtectedRoute><SyncVoiceDemo /></ProtectedRoute>} />
        <Route path="/newsfeed" element={<ProtectedRoute><Newsfeed /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsHub /></ProtectedRoute>} />
        <Route path="/learn" element={<ProtectedRoute><LearningCenter /></ProtectedRoute>} />

        <Route path="/sbo/settings" element={<ProtectedRoute><SboSettingsHub /></ProtectedRoute>} />
        <Route path="/sbo/settings/general" element={<ProtectedRoute><SboSettings /></ProtectedRoute>} />
        <Route path="/sbo/settings/workforce" element={<ProtectedRoute><SboWorkforceSettings /></ProtectedRoute>} />
        <Route path="/sbo/settings/billing-automation" element={<ProtectedRoute><SboBillingAutomation /></ProtectedRoute>} />
        <Route path="/sbo/settings/practice" element={<ProtectedRoute><SboPracticeSettings /></ProtectedRoute>} />
        <Route path="/sbo/settings/practice/automation" element={<ProtectedRoute><SboSchedulingAutomation /></ProtectedRoute>} />
        <Route path="/sbo/appointments" element={<ProtectedRoute><SboAppointments /></ProtectedRoute>} />
        <Route path="/sbo/dispatch" element={<ProtectedRoute><SboDispatch /></ProtectedRoute>} />
        <Route path="/sbo/catalog" element={<ProtectedRoute><SboCatalog /></ProtectedRoute>} />
        <Route path="/sbo/growth" element={<ProtectedRoute><SboGrowth /></ProtectedRoute>} />
        <Route path="/sbo/new-ticket" element={<ProtectedRoute><BusinessInternalTicketCreator /></ProtectedRoute>} />
        <Route path="/sbo/customers" element={<ProtectedRoute><SboCustomers /></ProtectedRoute>} />
        <Route path="/sbo/quick-intake" element={<ProtectedRoute><BusinessQuickIntake /></ProtectedRoute>} />
        <Route path="/sbo/customers/import" element={<ProtectedRoute><BusinessCustomerImport /></ProtectedRoute>} />
        <Route path="/sbo/pilot" element={<ProtectedRoute><BusinessPilotTest /></ProtectedRoute>} />
        <Route path="/sbo/tech-board" element={<ProtectedRoute><BusinessTechBoard /></ProtectedRoute>} />
        <Route path="/employee/technicians" element={<ProtectedRoute><BusinessTechBoard employeeMode /></ProtectedRoute>} />
        <Route path="/platform/business-assist" element={<PlatformRoute><BusinessQuickIntake /></PlatformRoute>} />
        <Route path="/platform/business-tech-board" element={<PlatformRoute><BusinessTechBoard /></PlatformRoute>} />
        <Route path="/leads" element={<ProtectedRoute><LeadsOnlyPreview /></ProtectedRoute>} />
        <Route path="/sbo/leads" element={<ProtectedRoute><SboLeads /></ProtectedRoute>} />
        <Route path="/sbo/reports" element={<ProtectedRoute><SboReports /></ProtectedRoute>} />
        <Route path="/sbo/finance" element={<ProtectedRoute><SboFinance /></ProtectedRoute>} />
        <Route path="/sbo/finance-intelligence" element={<ProtectedRoute><BusinessFinanceIntelligence /></ProtectedRoute>} />
        <Route path="/sbo/invoices" element={<ProtectedRoute><SboInvoices /></ProtectedRoute>} />
        <Route path="/sbo/partners" element={<ProtectedRoute><SboPartners /></ProtectedRoute>} />

        <Route path="/pm/settings" element={<ProtectedRoute><PmSettings /></ProtectedRoute>} />
        <Route path="/tenant/settings" element={<ProtectedRoute><TenantSettings /></ProtectedRoute>} />
        <Route path="/investor/settings" element={<ProtectedRoute><InvestorSettings /></ProtectedRoute>} />
        <Route path="/employee/settings" element={<ProtectedRoute><EmployeeSettings /></ProtectedRoute>} />
        <Route path="/billing/cash-fee-invoices" element={<ProtectedRoute><CashFeeInvoices /></ProtectedRoute>} />
        <Route path="/sales/*" element={<Navigate to="/customer" replace />} />
        <Route path="/customer" element={<ProtectedRoute><CustomerDashboard /></ProtectedRoute>} />
        <Route path="/customer/freelance" element={<ProtectedRoute founderOnly><Navigate to="/customer/freelance/overview" replace /></ProtectedRoute>} />
        <Route path="/customer/freelance/:section" element={<ProtectedRoute founderOnly><FreelanceWorkCenter /></ProtectedRoute>} />
        <Route path="/customer/games/softball" element={<ProtectedRoute><Softball /></ProtectedRoute>} />
        <Route path="/customer/games" element={<ProtectedRoute><CustomerGamesHome /></ProtectedRoute>} />
        <Route path="/customer/games/library" element={<ProtectedRoute><CustomerGamesLibrary /></ProtectedRoute>} />
        <Route path="/customer/games/clubs/room" element={<ProtectedRoute><CustomerCardClubLiveLobby /></ProtectedRoute>} />
        <Route path="/customer/games/clubs/room-preview" element={<ProtectedRoute><CustomerCardClubRoom /></ProtectedRoute>} />
        <Route path="/customer/games/357" element={<ProtectedRoute><CustomerGames /></ProtectedRoute>} />
        <Route path="/customer/games/table" element={<ProtectedRoute><CustomerPokerTable /></ProtectedRoute>} />
        <Route path="/customer/games/variant" element={<ProtectedRoute><CustomerPokerVariantTable /></ProtectedRoute>} />
        <Route path="/customer/games/join" element={<ProtectedRoute><CustomerJoinPokerRoom /></ProtectedRoute>} />
        <Route path="/customer/games/new" element={<ProtectedRoute><CustomerNewPokerGame /></ProtectedRoute>} />
        <Route path="/customer/games/fyb" element={<ProtectedRoute><CustomerPokerVariantTable variant="fyb" /></ProtectedRoute>} />
        <Route path="/customer/games/442" element={<ProtectedRoute><CustomerPokerVariantTable variant="442" /></ProtectedRoute>} />
        <Route path="/customer/games/bozo" element={<ProtectedRoute><CustomerPokerVariantTable variant="bozo" /></ProtectedRoute>} />
        <Route path="/customer/games/manual" element={<ProtectedRoute><CustomerManualPoker /></ProtectedRoute>} />
        <Route path="/customer/games/queen-follower" element={<ProtectedRoute><CustomerPokerVariantTable variant="queen-follower" /></ProtectedRoute>} />
        <Route path="/customer/games/clubs" element={<ProtectedRoute><CustomerCardClubHub /></ProtectedRoute>} />
        <Route path="/customer/games/clubs/local-preview" element={<ProtectedRoute><CustomerCardClubs /></ProtectedRoute>} />
        <Route path="/customer/affiliate" element={<ProtectedRoute><AffiliateDashboard /></ProtectedRoute>} />
        <Route path="/customer/store" element={<ProtectedRoute><CustomerStore /></ProtectedRoute>} />
        <Route path="/customer/favorites" element={<ProtectedRoute><CustomerFavorites /></ProtectedRoute>} />
        <Route path="/customer/business-cards" element={<ProtectedRoute><CustomerBusinessCards /></ProtectedRoute>} />
        <Route path="/customer/rolodex" element={<ProtectedRoute><CustomerBusinessCards /></ProtectedRoute>} />
        <Route path="/customer/my-qr" element={<ProtectedRoute><MyConnectQR /></ProtectedRoute>} />
        <Route path="/customer/secure-wallet" element={<ProtectedRoute><SecureWalletPilot /></ProtectedRoute>} />
        <Route path="/customer/business-cards/:favoriteId" element={<ProtectedRoute><CustomerBusinessCardDetail /></ProtectedRoute>} />
        <Route path="/customer/new-request" element={<ProtectedRoute><CustomerNewRequest /></ProtectedRoute>} />
        <Route path="/customer/marketplace" element={<ProtectedRoute><CustomerMarketplaceAvailability /></ProtectedRoute>} />
        <Route path="/customer/inbox" element={<ProtectedRoute><InboxPage /></ProtectedRoute>} />
        <Route path="/customer/tickets" element={<ProtectedRoute><CustomerTickets /></ProtectedRoute>} />
        <Route path="/customer/invoices" element={<ProtectedRoute><CustomerInvoices /></ProtectedRoute>} />
        <Route path="/customer/settings" element={<ProtectedRoute><CustomerSettings /></ProtectedRoute>} />
        <Route path="/customer/finance" element={<ProtectedRoute><CustomerFinance /></ProtectedRoute>} />
        <Route path="/customer/health" element={<ProtectedRoute><CustomerHealth /></ProtectedRoute>} />
        <Route path="/customer/forge" element={<ProtectedRoute founderOnly><CustomerForge /></ProtectedRoute>} />
        <Route path="/customer/executive-closet" element={<ProtectedRoute founderOnly><CustomerExecutiveCloset /></ProtectedRoute>} />
        <Route path="/customer/vision-board" element={<ProtectedRoute founderOnly><PrivateVisionBoard /></ProtectedRoute>} />
        <Route path="/customer/command-center" element={<ProtectedRoute founderOnly><PrivateCommandCenter /></ProtectedRoute>} />
        <Route path="/customer/edge" element={<ProtectedRoute><CustomerEdgeBtc15m /></ProtectedRoute>} />
        <Route path="/customer/edge/sports" element={<ProtectedRoute><CustomerEdge /></ProtectedRoute>} />
        <Route path="/customer/day-trading-futures" element={<ProtectedRoute founderOnly><DayTradingFutures /></ProtectedRoute>} />
        <Route path="/customer/tasks" element={<ProtectedRoute><CustomerTasks /></ProtectedRoute>} />
        <Route path="/customer/projects" element={<ProtectedRoute><CustomerProjects /></ProtectedRoute>} />
        <Route path="/customer/plans" element={<ProtectedRoute><CustomerPlans /></ProtectedRoute>} />
        <Route path="/customer/family" element={<ProtectedRoute><Household /></ProtectedRoute>} />
        <Route path="/customer/discover" element={<ProtectedRoute><CustomerDiscover /></ProtectedRoute>} />
        <Route path="/customer/weather" element={<ProtectedRoute><CustomerWeather /></ProtectedRoute>} />
        <Route path="/customer/traffic" element={<ProtectedRoute><CustomerTraffic /></ProtectedRoute>} />
        <Route path="/customer/discover/professional" element={<ProtectedRoute><CustomerProfessionalDiscover /></ProtectedRoute>} />
        <Route path="/customer/appointments" element={<ProtectedRoute><CustomerAppointments /></ProtectedRoute>} />
        <Route path="/sbo/inbox" element={<ProtectedRoute><InboxPage /></ProtectedRoute>} />
        <Route path="/sbo" element={<ProtectedRoute><SboDashboard /></ProtectedRoute>} />
        <Route path="/sbo/metrics/zip" element={<ProtectedRoute><SboZipLeaderboard /></ProtectedRoute>} />
        <Route path="/dashboard" element={<Navigate to="/sbo" replace />} />
        <Route path="/employee/inbox" element={<ProtectedRoute><InboxPage /></ProtectedRoute>} />
        <Route path="/employee" element={<ProtectedRoute><EmployeeRoleDashboard /></ProtectedRoute>} />
        <Route path="/pm" element={<ProtectedRoute><PropertyManagerDashboard /></ProtectedRoute>} />
        <Route path="/pm/calendar" element={<ProtectedRoute><PropertyManagerCalendar /></ProtectedRoute>} />
        <Route path="/pm/employees" element={<ProtectedRoute><PMEmployees /></ProtectedRoute>} />
        <Route path="/pm/team" element={<ProtectedRoute><PMTeamOwner /></ProtectedRoute>} />
        <Route path="/pm/staff" element={<ProtectedRoute><PMStaffDashboard /></ProtectedRoute>} />
        <Route path="/pm/investors" element={<ProtectedRoute><PMInvestorManagement /></ProtectedRoute>} />
        <Route path="/pm/properties" element={<ProtectedRoute><PMPropertiesIndex /></ProtectedRoute>} />
        <Route path="/pm/work-orders" element={<ProtectedRoute><PMWorkOrders /></ProtectedRoute>} />
        <Route path="/pm/properties/new" element={<ProtectedRoute><PMPropertyCreate /></ProtectedRoute>} />
        <Route path="/pm/handoff" element={<ProtectedRoute><PMHandoffWizard /></ProtectedRoute>} />
        <Route path="/pm/document-requests" element={<ProtectedRoute><PMDocumentCoordination /></ProtectedRoute>} />
        <Route path="/pm/rent-increases" element={<ProtectedRoute><PMRentIncrease /></ProtectedRoute>} />
        <Route path="/pm/rent-correction" element={<ProtectedRoute><PMRentCorrection /></ProtectedRoute>} />
        <Route path="/pm/lease-builder" element={<ProtectedRoute><PMLeaseBuilder /></ProtectedRoute>} />
        <Route path="/pm/onboarding" element={<ProtectedRoute><PMOnboardingHub /></ProtectedRoute>} />
        <Route path="/pm/leads" element={<ProtectedRoute><PMLeads /></ProtectedRoute>} />
        <Route path="/pm/add-ons" element={<ProtectedRoute><PMLeadAddons /></ProtectedRoute>} />
        <Route path="/pm/apply" element={<ProtectedRoute><PMApplicationForm /></ProtectedRoute>} />
        <Route path="/pm/payments" element={<ProtectedRoute><PMPayments /></ProtectedRoute>} />
        <Route path="/pm/tenant-statement/:tenantId" element={<ProtectedRoute><TenantStatementPage owner /></ProtectedRoute>} />
        <Route path="/pm/payment-setup" element={<ProtectedRoute><PMCollectionSetup /></ProtectedRoute>} />
        <Route path="/pm/tenants" element={<ProtectedRoute><PMTenantsIndex /></ProtectedRoute>} />
        <Route path="/pm/properties/:propertyId" element={<ProtectedRoute><PMPropertyDetail /></ProtectedRoute>} />
        <Route path="/tenant" element={<ProtectedRoute><TenantDashboard /></ProtectedRoute>} />
        <Route path="/tenant/statement/:tenantId" element={<ProtectedRoute><TenantStatementPage /></ProtectedRoute>} />
        <Route path="/tenant/accept" element={<ProtectedRoute><TenantAcceptInvite /></ProtectedRoute>} />
        <Route path="/tenant/invite" element={<ProtectedRoute><TenantAcceptInvite /></ProtectedRoute>} />
        <Route path="/investor" element={<ProtectedRoute><InvestorDashboard /></ProtectedRoute>} />
        <Route path="/investor/properties" element={<ProtectedRoute><PMInvestorPortfolio /></ProtectedRoute>} />
        <Route path="/investor/accept" element={<ProtectedRoute><InvestorAcceptInvite /></ProtectedRoute>} />
        <Route path="/tickets" element={<ProtectedRoute><TicketsBoard /></ProtectedRoute>} />
        <Route path="/tickets/new" element={<ProtectedRoute><Navigate to="/customer/new-request" replace /></ProtectedRoute>} />
        <Route path="/tickets/:id" element={<ProtectedRoute><TicketDetail /></ProtectedRoute>} />
        <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
        <Route path="/inbox" element={<ProtectedRoute><InboxPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><IdentitySettings /></ProtectedRoute>} />
        <Route path="/profile/legacy" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
        <Route path="/upgrade" element={<ProtectedRoute><Upgrade /></ProtectedRoute>} />
        <Route path="/connect" element={<ProtectedRoute><ConnectSportsBridge /></ProtectedRoute>} />
        <Route path="/connect/softball" element={<ProtectedRoute><SportsHub softball /></ProtectedRoute>} />
        <Route path="/connect/sports" element={<ProtectedRoute><SportsHub /></ProtectedRoute>} />
        <Route path="/connect/events/:eventId" element={<ProtectedRoute><SocialEventDetail /></ProtectedRoute>} />
        <Route path="/connect/groups/:groupId" element={<ProtectedRoute><SocialGroupDashboard /></ProtectedRoute>} />
        <Route path="/connect/sports/commissioner" element={<ProtectedRoute><SportsCommissionerDashboard /></ProtectedRoute>} />
        <Route path="/connect/sports/commissioner/:organizationId" element={<ProtectedRoute><SportsCommissionerDashboard /></ProtectedRoute>} />
        <Route path="/connect/groups/:groupId/sports" element={<ProtectedRoute><SportsTeamDashboard /></ProtectedRoute>} />
        <Route path="/connect/groups/:groupId/sports/games/:gameId" element={<ProtectedRoute><SoftballGameDayAdvanced /></ProtectedRoute>} />
        <Route path="/team/invites" element={<ProtectedRoute><TeamInvites /></ProtectedRoute>} />
        <Route path="/team" element={<ProtectedRoute><TeamInvites /></ProtectedRoute>} />
        <Route path="/" element={<ProtectedRoute><Navigate to="/customer" replace /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      </MobileRouteMotion>
      </Suspense>
      <IdentityOnboardingGate />
      <SyncAssistantLauncher />
      <RoleAwareMobileNav />
    </div>
  );
}
