import { api } from './axios';
import type {
  AdminDashboard,
  ApiResponse,
  AttendanceRecord,
  AuditLogRecord,
  Branch,
  BranchPayload,
  CertificateRecord,
  CoinTransaction,
  CoinWallet,
  DebtorRecord,
  PaymentTransactionRecord,
  RecordPaymentPayload,
  StudentPaymentResult,
  Course,
  CoursePayload,
  CreateUserPayload,
  ExamRecord,
  ExercisePayload,
  ExerciseResult,
  ExpenseRecord,
  FinanceSummary,
  Group,
  GroupPayload,
  HomeworkRecord,
  Lesson,
  LessonPayload,
  ManagedUser,
  MessageRecord,
  NotificationRecord,
  PaymentRecord,
  QuestionPayload,
  ScheduleRecord,
  StudentCourse,
  StudentDashboard,
  StudentExercise,
  StudentExerciseSummary,
  StudentLookup,
  StudentProfile,
  StudentProgress,
  SuperAdminOverview,
  SystemSettingRecord,
  SystemUser,
  TeacherDashboard,
  TeacherExercise,
  UpdateUserPayload,
} from '../types';

async function get<T>(url: string, params?: Record<string, string>): Promise<T> {
  const res = await api.get<ApiResponse<T>>(url, { params });
  return res.data.data as T;
}
async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await api.post<ApiResponse<T>>(url, body ?? {});
  return res.data.data as T;
}
async function put<T>(url: string, body: unknown): Promise<T> {
  const res = await api.put<ApiResponse<T>>(url, body);
  return res.data.data as T;
}
async function del<T = unknown>(url: string): Promise<T> {
  const res = await api.delete<ApiResponse<T>>(url);
  return res.data.data as T;
}

export const superAdminApi = {
  overview: () => get<SuperAdminOverview>('/superadmin/overview'),
  finance: () => get<FinanceSummary>('/superadmin/finance'),
  admins: () => get<ManagedUser[]>('/superadmin/admins'),
  createAdmin: (p: CreateUserPayload) => post<ManagedUser>('/superadmin/admins', p),
  updateAdmin: (id: string, p: UpdateUserPayload) => put<ManagedUser>(`/superadmin/admins/${id}`, p),
  deleteAdmin: (id: string) => del(`/superadmin/admins/${id}`),
  users: () => get<SystemUser[]>('/superadmin/users'),
  auditLogs: () => get<AuditLogRecord[]>('/superadmin/audit-logs'),
  settings: () => get<SystemSettingRecord[]>('/superadmin/settings'),
  updateSetting: (id: string, value: string) => put<SystemSettingRecord>(`/superadmin/settings/${id}`, { value }),
};

export const branchApi = {
  list: () => get<Branch[]>('/branches'),
  create: (p: BranchPayload) => post<Branch>('/branches', p),
  update: (id: string, p: BranchPayload) => put<Branch>(`/branches/${id}`, p),
  remove: (id: string) => del(`/branches/${id}`),
};

export const adminApi = {
  dashboard: () => get<AdminDashboard>('/admin/dashboard'),
  students: () => get<ManagedUser[]>('/admin/students'),
  student: (id: string) => get<StudentProfile>(`/admin/students/${id}`),
  createStudent: (p: CreateUserPayload) => post<ManagedUser>('/admin/students', p),
  updateStudent: (id: string, p: UpdateUserPayload) => put<ManagedUser>(`/admin/students/${id}`, p),
  deleteStudent: (id: string) => del(`/admin/students/${id}`),
  teachers: () => get<ManagedUser[]>('/admin/teachers'),
  createTeacher: (p: CreateUserPayload) => post<ManagedUser>('/admin/teachers', p),
  updateTeacher: (id: string, p: UpdateUserPayload) => put<ManagedUser>(`/admin/teachers/${id}`, p),
  deleteTeacher: (id: string) => del(`/admin/teachers/${id}`),
  courses: () => get<Course[]>('/admin/courses'),
  createCourse: (p: CoursePayload) => post<Course>('/admin/courses', p),
  updateCourse: (id: string, p: CoursePayload) => put<Course>(`/admin/courses/${id}`, p),
  deleteCourse: (id: string) => del(`/admin/courses/${id}`),
  addLevel: (courseId: string, title?: string) => post<Course>(`/admin/courses/${courseId}/levels`, { title }),
  updateLevel: (levelId: string, title?: string) => put<Course>(`/admin/levels/${levelId}`, { title }),
  deleteLevel: (levelId: string) => del<Course>(`/admin/levels/${levelId}`),
  reorderLevels: (courseId: string, levelIds: string[]) => put<Course>(`/admin/courses/${courseId}/levels/order`, { levelIds }),
  lessons: (courseId: string) => get<Lesson[]>(`/admin/courses/${courseId}/lessons`),
  createLesson: (courseId: string, p: LessonPayload) => post<Lesson>(`/admin/courses/${courseId}/lessons`, p),
  updateLesson: (id: string, p: LessonPayload) => put<Lesson>(`/admin/lessons/${id}`, p),
  deleteLesson: (id: string) => del(`/admin/lessons/${id}`),
  groups: () => get<Group[]>('/admin/groups'),
  createGroup: (p: GroupPayload) => post<Group>('/admin/groups', p),
  updateGroup: (id: string, p: GroupPayload) => put<Group>(`/admin/groups/${id}`, p),
  deleteGroup: (id: string) => del(`/admin/groups/${id}`),
  addMember: (groupId: string, studentId: string) => post<Group>(`/admin/groups/${groupId}/students`, { studentId }),
  removeMember: (groupId: string, studentId: string) => del<Group>(`/admin/groups/${groupId}/students/${studentId}`),
  schedules: () => get<ScheduleRecord[]>('/admin/schedules'),
  payments: (studentId?: string) => get<PaymentRecord[]>('/admin/payments', studentId ? { studentId } : undefined),
  debtors: () => get<DebtorRecord[]>('/admin/debtors'),
  paymentTransactions: () => get<PaymentTransactionRecord[]>('/admin/payments/transactions'),
  payInvoice: (paymentId: string, p: RecordPaymentPayload) => post<PaymentRecord>(`/admin/payments/${paymentId}/pay`, p),
  payStudent: (studentId: string, p: RecordPaymentPayload) => post<StudentPaymentResult>(`/admin/students/${studentId}/pay`, p),
  expenses: () => get<ExpenseRecord[]>('/admin/expenses'),
};

export const teacherApi = {
  dashboard: () => get<TeacherDashboard>('/teacher/dashboard'),
  groups: () => get<Group[]>('/teacher/groups'),
  group: (id: string) => get<Group>(`/teacher/groups/${id}`),
  addMember: (groupId: string, studentId: string) => post<Group>(`/teacher/groups/${groupId}/students`, { studentId }),
  removeMember: (groupId: string, studentId: string) => del<Group>(`/teacher/groups/${groupId}/students/${studentId}`),
  students: () => get<StudentProfile[]>('/teacher/students'),
  student: (id: string) => get<StudentProfile>(`/teacher/students/${id}`),
  searchStudents: (q: string) => get<StudentLookup[]>('/teacher/students/search', { q }),
  exercises: () => get<TeacherExercise[]>('/teacher/exercises'),
  createExercise: (p: ExercisePayload) => post<TeacherExercise>('/teacher/exercises', p),
  updateExercise: (id: string, p: ExercisePayload) => put<TeacherExercise>(`/teacher/exercises/${id}`, p),
  deleteExercise: (id: string) => del(`/teacher/exercises/${id}`),
  addQuestion: (exerciseId: string, p: QuestionPayload) => post<TeacherExercise>(`/teacher/exercises/${exerciseId}/questions`, p),
  updateQuestion: (id: string, p: QuestionPayload) => put<TeacherExercise>(`/teacher/questions/${id}`, p),
  deleteQuestion: (id: string) => del<TeacherExercise>(`/teacher/questions/${id}`),
  schedules: () => get<ScheduleRecord[]>('/teacher/schedules'),
  attendance: () => get<AttendanceRecord[]>('/teacher/attendance'),
  homework: () => get<HomeworkRecord[]>('/teacher/homework'),
  exams: () => get<ExamRecord[]>('/teacher/exams'),
};

export const studentApi = {
  dashboard: () => get<StudentDashboard>('/student/dashboard'),
  progress: () => get<StudentProgress>('/student/progress'),
  courses: () => get<StudentCourse[]>('/student/courses'),
  lessons: () => get<Lesson[]>('/student/lessons'),
  completeLesson: (id: string) => post<Lesson>(`/student/lessons/${id}/complete`),
  exercises: () => get<StudentExerciseSummary[]>('/student/exercises'),
  exercise: (id: string) => get<StudentExercise>(`/student/exercises/${id}`),
  submitExercise: (id: string, answers: Array<{ questionId: string; answer: string }>) =>
    post<ExerciseResult>(`/student/exercises/${id}/submit`, { answers }),
  coins: () => get<CoinTransaction[]>('/student/coins'),
  wallet: () => get<CoinWallet>('/student/coins/wallet'),
  convertCoins: (coins?: number) => post<CoinWallet>('/student/coins/convert', { coins }),
  payments: () => get<PaymentRecord[]>('/student/payments'),
  schedules: () => get<ScheduleRecord[]>('/student/schedules'),
  attendance: () => get<AttendanceRecord[]>('/student/attendance'),
  homework: () => get<HomeworkRecord[]>('/student/homework'),
  exams: () => get<ExamRecord[]>('/student/exams'),
  certificates: () => get<CertificateRecord[]>('/student/certificates'),
};

export const meApi = {
  messages: () => get<MessageRecord[]>('/me/messages'),
  notifications: () => get<NotificationRecord[]>('/me/notifications'),
};
