import React from 'react';
import { Navigate, Route, RouterProvider, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { ProfileSettingsPage } from './pages/shared/ProfileSettingsPage';

import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentCoursesPage } from './pages/student/StudentCoursesPage';
import { StudentLessonPage } from './pages/student/StudentLessonPage';
import { StudentLessonCoursePage } from './pages/student/StudentLessonCoursePage';
import { StudentLeoPracticePage } from './pages/student/StudentLeoPracticePage';
import { StudentPathPage } from './pages/student/path/StudentPathPage';
import { StudentPathLessonPage } from './pages/student/path/StudentPathLessonPage';
import { StudentWordsPage } from './pages/student/words/StudentWordsPage';
import { StudentWordsSessionPage } from './pages/student/words/StudentWordsSessionPage';
import { StudentExamsPage } from './pages/student/StudentExamsPage';
import { StudentJournalPage } from './pages/student/StudentJournalPage';
import { StudentHomeworkPage } from './pages/student/StudentHomeworkPage';
import { StudentHomeworkRunPage } from './pages/student/StudentHomeworkRunPage';
import { StudentCoinsPage } from './pages/student/StudentCoinsPage';

import { TeacherDashboardPage } from './pages/teacher/TeacherDashboardPage';
import { TeacherGroupsPage } from './pages/teacher/TeacherGroupsPage';
import { TeacherGroupDetailsPage } from './pages/teacher/TeacherGroupDetailsPage';
import { TeacherStudentsPage } from './pages/teacher/TeacherStudentsPage';
import { TeacherHomeworkPage } from './pages/teacher/TeacherHomeworkPage';
import { TeacherExamsPage } from './pages/teacher/TeacherExamsPage';
import { TeacherProgressPage } from './pages/teacher/TeacherProgressPage';
import { TeacherJournalPage } from './pages/teacher/TeacherJournalPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminBranchesPage } from './pages/admin/AdminBranchesPage';
import { AdminGroupsPage } from './pages/admin/AdminGroupsPage';
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage';
import { AdminLessonsPage } from './pages/admin/AdminLessonsPage';
import { AdminAiAssistantPage } from './pages/admin/AdminAiAssistantPage';
import { AdminLessonCoursePage } from './pages/admin/AdminLessonCoursePage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminExpensesPage } from './pages/admin/AdminExpensesPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';

import { SuperAdminOverviewPage } from './pages/superadmin/SuperAdminOverviewPage';
import { SuperAdminAdminsPage } from './pages/superadmin/SuperAdminAdminsPage';
import { SuperAdminBranchesPage } from './pages/superadmin/SuperAdminBranchesPage';
import { SuperAdminRolesUsersPage } from './pages/superadmin/SuperAdminRolesUsersPage';
import { SuperAdminFinancePage } from './pages/superadmin/SuperAdminFinancePage';
import { SuperAdminAuditLogsPage } from './pages/superadmin/SuperAdminAuditLogsPage';
import { SuperAdminSettingsPage } from './pages/superadmin/SuperAdminSettingsPage';
import { StudentWelcomeGate } from './pages/WelcomeScreen';

const RootRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading, getDefaultRouteForRole } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
};

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Student Routes */}
        <Route element={<ProtectedRoute allowedRoles={['Student']} />}>
          <Route element={<StudentWelcomeGate />}>
          <Route element={<AppShell />}>
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/student/courses" element={<StudentCoursesPage />} />
            <Route path="/student/lessons" element={<StudentLessonPage />} />
            <Route path="/student/lessons/:courseId" element={<StudentLessonCoursePage />} />
            <Route path="/student/practice" element={<StudentLeoPracticePage />} />
            <Route path="/student/path" element={<StudentPathPage />} />
            <Route path="/student/words" element={<StudentWordsPage />} />
            <Route path="/student/exams" element={<StudentExamsPage />} />
            <Route path="/student/journal" element={<StudentJournalPage />} />
            <Route path="/student/homework" element={<StudentHomeworkPage />} />
            <Route path="/student/homework/:homeworkId" element={<StudentHomeworkRunPage />} />
            <Route path="/student/coins" element={<StudentCoinsPage />} />
            <Route path="/student/profile" element={<ProfileSettingsPage />} />
          </Route>
          {/* A lesson fills the whole screen, without the side menu. */}
          <Route path="/student/path/:levelId" element={<StudentPathLessonPage />} />
          <Route path="/student/words/:mode" element={<StudentWordsSessionPage />} />
          </Route>
        </Route>

        {/* Teacher Routes */}
        <Route element={<ProtectedRoute allowedRoles={['Teacher']} />}>
          <Route element={<AppShell />}>
            <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
            <Route path="/teacher/groups" element={<TeacherGroupsPage />} />
            <Route path="/teacher/groups/:groupId" element={<TeacherGroupDetailsPage />} />
            <Route path="/teacher/students" element={<TeacherStudentsPage />} />
            <Route path="/teacher/homework" element={<TeacherHomeworkPage />} />
            <Route path="/teacher/exams" element={<TeacherExamsPage />} />
            <Route path="/teacher/journal" element={<TeacherJournalPage />} />
            <Route path="/teacher/progress" element={<TeacherProgressPage />} />
            <Route path="/teacher/profile" element={<ProfileSettingsPage />} />
          </Route>
        </Route>

        {/* Admin Routes */}
        <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
          <Route element={<AppShell />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/branches" element={<AdminBranchesPage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/profile" element={<ProfileSettingsPage />} />
          </Route>
        </Route>

        {/* Day-to-day centre work: the admin and the SuperAdmin share these pages */}
        <Route element={<ProtectedRoute allowedRoles={['Admin', 'SuperAdmin']} />}>
          <Route element={<AppShell />}>
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/groups" element={<AdminGroupsPage />} />
            <Route path="/admin/courses" element={<AdminCoursesPage />} />
            <Route path="/admin/lessons" element={<AdminLessonsPage />} />
            <Route path="/admin/ai" element={<AdminAiAssistantPage />} />
            <Route path="/admin/lessons/:courseId" element={<AdminLessonCoursePage />} />
            <Route path="/admin/payments" element={<AdminPaymentsPage />} />
            <Route path="/admin/expenses" element={<AdminExpensesPage />} />
          </Route>
        </Route>

        {/* SuperAdmin Routes */}
        <Route element={<ProtectedRoute allowedRoles={['SuperAdmin']} />}>
          <Route element={<AppShell />}>
            <Route path="/superadmin/overview" element={<SuperAdminOverviewPage />} />
            <Route path="/superadmin/admins" element={<SuperAdminAdminsPage />} />
            <Route path="/superadmin/branches" element={<SuperAdminBranchesPage />} />
            <Route path="/superadmin/users" element={<SuperAdminRolesUsersPage />} />
            <Route path="/superadmin/finance" element={<SuperAdminFinancePage />} />
            <Route path="/superadmin/audit-logs" element={<SuperAdminAuditLogsPage />} />
            <Route path="/superadmin/settings" element={<SuperAdminSettingsPage />} />
            <Route path="/superadmin/profile" element={<ProfileSettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<RootRedirect />} />
</>,
  ),
);

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
