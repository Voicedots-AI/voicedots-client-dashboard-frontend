import { Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import { useAuth } from "@/context/AuthContext";
import { useMasterWizard } from "@/hooks/useMasterWizard";
import AuthLayout from "../layouts/AuthLayout";
import DashboardLayout from "../layouts/DashboardLayout";
import ProtectedRoute from "@/routes/ProtectedRoute";
import EmailFeatureGuard from "@/routes/EmailFeatureGuard";

const ErpPage = lazy(() => import("@/pages/dashboard/ErpPage"));
const QuestionPaperPage = lazy(() => import("@/pages/dashboard/QuestionPaperPage"));
const AttendancePage = lazy(() => import("@/pages/dashboard/AttendancePage"));
const MasterWizardPage = lazy(() => import("@/pages/dashboard/MasterWizardPage"));
const TeacherStudentRecords = lazy(() => import("@/pages/dashboard/TeacherStudentRecords"));
const CollegeManagementPage = lazy(() => import("@/pages/dashboard/CollegeManagementPage"));
const LoginPage = lazy(() => import("../pages/LoginPage"));
const HomePage = lazy(() => import("@/pages/dashboard/HomePage").then((module) => ({ default: module.HomePage })));
const ConversationsPage = lazy(() => import("@/pages/dashboard/ConversationsPage").then((module) => ({ default: module.ConversationsPage })));
const ConversationDetails = lazy(() => import("@/pages/dashboard/ConversationDetails").then((module) => ({ default: module.ConversationDetails })));
const LeadsPage = lazy(() => import("@/pages/dashboard/LeadsPage").then((module) => ({ default: module.LeadsPage })));
const TicketsPage = lazy(() => import("@/pages/dashboard/TicketsPage").then((module) => ({ default: module.TicketsPage })));
const KnowledgePage = lazy(() => import("@/pages/dashboard/KnowledgePage"));
const SettingsPage = lazy(() => import("@/pages/dashboard/SettingsPage"));
const CallingPage = lazy(() => import("@/pages/dashboard/communications/CallingPage"));
const WhatsAppPage = lazy(() => import("@/pages/dashboard/communications/WhatsAppPage"));
const EmailPage = lazy(() => import("@/pages/dashboard/email/EmailPage"));
const InboxPage = lazy(() => import("@/pages/dashboard/email/EmailWorkspacePages").then((m) => ({ default: m.InboxPage })));
const SingleEmailPage = lazy(() => import("@/pages/dashboard/email/EmailWorkspacePages").then((m) => ({ default: m.SingleEmailPage })));
const EmailTemplatesPage = lazy(() => import("@/pages/dashboard/email/EmailWorkspacePages").then((m) => ({ default: m.TemplatesPage })));
const EmailCampaignsPage = lazy(() => import("@/pages/dashboard/email/EmailWorkspacePages").then((m) => ({ default: m.CampaignsPage })));
const EmailAutomationsPage = lazy(() => import("@/pages/dashboard/email/EmailWorkspacePages").then((m) => ({ default: m.AutomationsPage })));
const EmailSettingsPage = lazy(() => import("@/pages/dashboard/email/EmailWorkspacePages").then((m) => ({ default: m.EmailSettingsPage })));

const PageLoader = () => <div className="flex min-h-48 items-center justify-center text-sm font-medium text-slate-500">Loading…</div>;

const AttendanceView = () => {
  const { user } = useAuth();
  const staff = user?.portal_role === "placement_staff";
  const wizard = useMasterWizard(!staff);
  if (staff) return <TeacherStudentRecords />;
  if (wizard === "checking") return <PageLoader />;
  return wizard === "enabled" ? <MasterWizardPage /> : <AttendancePage />;
};

const AppRoutes = () => {
  return (
    <Suspense fallback={<PageLoader />}><Routes>
      {/* ROOT */}
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* AUTH */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      {/* PROTECTED ROUTES */}
      <Route element={<ProtectedRoute />}>
        {/* DASHBOARD */}
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<HomePage />} />

          {/* CONVERSATIONS */}
          <Route path="conversations" element={<ConversationsPage />} />
          <Route
            path="conversations/:id"
            element={<ConversationDetails />}
          />

          {/* LEADS */}
          <Route path="leads" element={<LeadsPage />} />

          {/* SUPPORT TICKETS */}
          <Route path="tickets" element={<TicketsPage />} />

          {/* COMMUNICATIONS — AI calling + WhatsApp (shown; not wired yet) */}
          <Route path="communications" element={<Navigate to="/dashboard/communications/calling" replace />} />
          <Route path="communications/calling" element={<CallingPage />} />
          <Route path="communications/whatsapp" element={<WhatsAppPage />} />

          {/* GMAIL CHANNEL — organization entitlement required */}
          <Route element={<EmailFeatureGuard />}>
            <Route path="communications/gmail" element={<EmailPage />}>
              <Route index element={<Navigate to="inbox" replace />} />
              <Route path="inbox" element={<InboxPage />} />
              <Route path="single" element={<SingleEmailPage />} />
              <Route path="templates" element={<EmailTemplatesPage />} />
              <Route path="campaigns" element={<EmailCampaignsPage />} />
              <Route path="automations" element={<EmailAutomationsPage />} />
              <Route path="settings" element={<EmailSettingsPage />} />
            </Route>
          </Route>
          <Route path="communications/email/*" element={<Navigate to="/dashboard/communications/gmail" replace />} />
          <Route path="email/*" element={<Navigate to="/dashboard/communications/gmail" replace />} />

          {/* KNOWLEDGE BASE */}
          <Route path="knowledge" element={<KnowledgePage />} />
          <Route path="knowledge/iq" element={<KnowledgePage iq />} />


          <Route path="college" element={<Navigate to="/dashboard/placement-management" replace />} />
          <Route path="placement-management" element={<CollegeManagementPage />} />
          <Route path="erp" element={<ErpPage />} />
          <Route path="question-papers/*" element={<QuestionPaperPage />} />
          <Route path="attendance" element={<AttendanceView />} />
          <Route path="attendance/teacher" element={<TeacherStudentRecords />} />
          <Route path="attendance/classic" element={<AttendancePage />} />

          {/* SETTINGS */}
          <Route path="settings" element={<SettingsPage />} />

          {/* DASHBOARD FALLBACK */}
          <Route
            path="*"
            element={<Navigate to="/dashboard" replace />}
          />
        </Route>

        {/* GLOBAL 404 */}
        <Route path="*" element={<div>Page not found</div>} />
      </Route>
    </Routes></Suspense>
  );
};

export default AppRoutes;
