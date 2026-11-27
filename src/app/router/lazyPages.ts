import { lazy } from "react";

export const FoundationPage = lazy(() =>
  import("@/modules/foundation/pages/FoundationPage").then((module) => ({
    default: module.FoundationPage,
  })),
);

export const LoginPage = lazy(() => import("@/modules/auth/pages/LoginPage").then((module) => ({ default: module.LoginPage })));
export const AccessDeniedPage = lazy(() => import("@/modules/auth/pages/AccessDeniedPage").then((module) => ({ default: module.AccessDeniedPage })));
export const DashboardPage = lazy(() => import("@/modules/dashboard/pages/DashboardPage").then((module) => ({ default: module.DashboardPage })));
export const ReportsPage = lazy(() => import("@/modules/reports/pages/ReportsPage").then((module) => ({ default: module.ReportsPage })));
export const AdsPage = lazy(() => import("@/modules/ads/pages/AdsPage").then((module) => ({ default: module.AdsPage })));
export const AnnouncementsPage = lazy(() => import("@/modules/announcements/pages/AnnouncementsPage").then((module) => ({ default: module.AnnouncementsPage })));
export const OperationsPage = lazy(() => import("@/modules/operations/pages/OperationsPage").then((module) => ({ default: module.OperationsPage })));
export const AuditLogsPage = lazy(() => import("@/modules/audit/pages/AuditLogsPage").then((module) => ({ default: module.AuditLogsPage })));
export const AuditLogDetailPage = lazy(() => import("@/modules/audit/pages/AuditLogDetailPage").then((module) => ({ default: module.AuditLogDetailPage })));
export const UsersPage = lazy(() => import("@/modules/users/pages/UsersPage").then((module) => ({ default: module.UsersPage })));
export const UserDetailPage = lazy(() => import("@/modules/users/pages/UserDetailPage").then((module) => ({ default: module.UserDetailPage })));
export const OrganizationsPage = lazy(() => import("@/modules/organizations/pages/OrganizationsPage").then((module) => ({ default: module.OrganizationsPage })));
export const OrganizationDetailPage = lazy(() => import("@/modules/organizations/pages/OrganizationDetailPage").then((module) => ({ default: module.OrganizationDetailPage })));
export const OwnershipTransfersPage = lazy(() => import("@/modules/organizations/pages/OwnershipTransfersPage").then((module) => ({ default: module.OwnershipTransfersPage })));
export const JobsPage = lazy(() => import("@/modules/jobs/pages/JobsPage").then((module) => ({ default: module.JobsPage })));
export const JobDetailPage = lazy(() => import("@/modules/jobs/pages/JobDetailPage").then((module) => ({ default: module.JobDetailPage })));
export const ApplicationsPage = lazy(() => import("@/modules/applications/pages/ApplicationsPage").then((module) => ({ default: module.ApplicationsPage })));
export const ApplicationDetailPage = lazy(() => import("@/modules/applications/pages/ApplicationDetailPage").then((module) => ({ default: module.ApplicationDetailPage })));
export const CoursesPage = lazy(() => import("@/modules/courses/pages/CoursesPage").then((module) => ({ default: module.CoursesPage })));
export const CourseCreatePage = lazy(() => import("@/modules/courses/pages/CourseCreatePage").then((module) => ({ default: module.CourseCreatePage })));
export const CourseDetailPage = lazy(() => import("@/modules/courses/pages/CourseDetailPage").then((module) => ({ default: module.CourseDetailPage })));
export const ReferenceDataPage = lazy(() => import("@/modules/referenceData/pages/ReferenceDataPage").then((module) => ({ default: module.ReferenceDataPage })));
export const BillingPage = lazy(() => import("@/modules/billing/pages/BillingPage").then((module) => ({ default: module.BillingPage })));
export const BillingDetailPage = lazy(() => import("@/modules/billing/pages/BillingDetailPage").then((module) => ({ default: module.BillingDetailPage })));
export const PrivacyPage = lazy(() => import("@/modules/privacy/pages/PrivacyPage").then((module) => ({ default: module.PrivacyPage })));
export const SupportInboxPage = lazy(() => import("@/modules/support/pages/SupportInboxPage").then((module) => ({ default: module.SupportInboxPage })));
export const SupportCaseDetailPage = lazy(() => import("@/modules/support/pages/SupportCaseDetailPage").then((module) => ({ default: module.SupportCaseDetailPage })));
