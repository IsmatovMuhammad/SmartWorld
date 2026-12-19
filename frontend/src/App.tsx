import React from 'react';
import { Navigate, Route, RouterProvider, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ExerciseGuardProvider } from './context/ExerciseGuardContext';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ProfileSettingsPage } from './pages/shared/ProfileSettingsPage';

import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentCoursesPage } from './pages/student/StudentCoursesPage';
import { StudentLessonPage } from './pages/student/StudentLessonPage';
import { StudentExercisePage } from './pages/student/StudentExercisePage';
import { StudentExamsPage } from './pages/student/StudentExamsPage';
import { StudentProgressPage } from './pages/student/StudentProgressPage';
import { StudentAttendancePage } from './pages/student/StudentAttendancePage';
import { StudentHomeworkPage } from './pages/student/StudentHomeworkPage';
import { StudentCoinsPage } from './pages/student/StudentCoinsPage';
import { StudentCertificatesPage } from './pages/student/StudentCertificatesPage';
import { StudentMessagesPage } from './pages/student/StudentMessagesPage';

import { TeacherDashboardPage } from './pages/teacher/TeacherDashboardPage';
import { TeacherGroupsPage } from './pages/teacher/TeacherGroupsPage';
import { TeacherGroupDetailsPage } from './pages/teacher/TeacherGroupDetailsPage';
import { TeacherStudentsPage } from './pages/teacher/TeacherStudentsPage';
import { TeacherExercisesPage } from './pages/teacher/TeacherExercisesPage';
import { TeacherHomeworkPage } from './pages/teacher/TeacherHomeworkPage';
import { TeacherExamsPage } from './pages/teacher/TeacherExamsPage';
import { TeacherAttendancePage } from './pages/teacher/TeacherAttendancePage';
import { TeacherProgressPage } from './pages/teacher/TeacherProgressPage';
import { TeacherMessagesPage } from './pages/teacher/TeacherMessagesPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminBranchesPage } from './pages/admin/AdminBranchesPage';
import { AdminGroupsPage } from './pages/admin/AdminGroupsPage';
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage';
import { AdminSchedulesPage } from './pages/admin/AdminSchedulesPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminExpensesPage } from './pages/admin/AdminExpensesPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';

import { SuperAdminOverviewPage } from './pages/superadmin/SuperAdminOverviewPage';
import { SuperAdminAdminsPage } from './pages/superadmin/SuperAdminAdminsPage';
import { SuperAdminBranchesPage } from './pages/superadmin/SuperAdminBranchesPage';
import { SuperAdminRolesUsersPage } from './pages/superadmin/SuperAdminRolesUsersPage';
import { SuperAdminFinancePage } from './pages/superadmin/SuperAdminFinancePage';
import { SuperAdminAuditLogsPage } from './pages/superadmin/SuperAdminAuditLogsPage';
import { SuperAdminSettingsPage } from './pages/superadmin/SuperAdminSettingsPage';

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

        {/* Student Routes */}
        <Route element={<ProtectedRoute allowedRoles={['Student']} />}>
          <Route element={<AppShell />}>
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/student/courses" element={<StudentCoursesPage />} />
            <Route path="/student/lessons" element={<StudentLessonPage />} />
            <Route path="/student/exercises" element={<StudentExercisePage />} />
            <Route path="/student/exercises/:exerciseId" element={<StudentExercisePage />} />
            <Route path="/student/exams" element={<StudentExamsPage />} />
            <Route path="/student/progress" element={<StudentProgressPage />} />
            <Route path="/student/attendance" element={<StudentAttendancePage />} />
            <Route path="/student/homework" element={<StudentHomeworkPage />} />
            <Route path="/student/coins" element={<StudentCoinsPage />} />
            <Route path="/student/certificates" element={<StudentCertificatesPage />} />
            <Route path="/student/messages" element={<StudentMessagesPage />} />
            <Route path="/student/profile" element={<ProfileSettingsPage />} />
          </Route>
        </Route>

        {/* Teacher Routes */}
        <Route element={<ProtectedRoute allowedRoles={['Teacher']} />}>
          <Route element={<AppShell />}>
            <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
            <Route path="/teacher/groups" element={<TeacherGroupsPage />} />
            <Route path="/teacher/groups/:groupId" element={<TeacherGroupDetailsPage />} />
            <Route path="/teacher/students" element={<TeacherStudentsPage />} />
            <Route path="/teacher/exercises" element={<TeacherExercisesPage />} />
            <Route path="/teacher/homework" element={<TeacherHomeworkPage />} />
            <Route path="/teacher/exams" element={<TeacherExamsPage />} />
            <Route path="/teacher/attendance" element={<TeacherAttendancePage />} />
            <Route path="/teacher/progress" element={<TeacherProgressPage />} />
            <Route path="/teacher/messages" element={<TeacherMessagesPage />} />
            <Route path="/teacher/profile" element={<ProfileSettingsPage />} />
          </Route>
        </Route>

        {/* Admin Routes */}
        <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
          <Route element={<AppShell />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/branches" element={<AdminBranchesPage />} />
            <Route path="/admin/groups" element={<AdminGroupsPage />} />
            <Route path="/admin/courses" element={<AdminCoursesPage />} />
            <Route path="/admin/schedules" element={<AdminSchedulesPage />} />
            <Route path="/admin/payments" element={<AdminPaymentsPage />} />
            <Route path="/admin/expenses" element={<AdminExpensesPage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
            <Route path="/admin/profile" element={<ProfileSettingsPage />} />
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
            <ExerciseGuardProvider>
              <RouterProvider router={router} />
            </ExerciseGuardProvider>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
