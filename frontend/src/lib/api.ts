import { api } from './axios';
import type {
  AdminDashboard,
  AiChatMessage,
  AiLanguage,
  AiExplanation,
  AiLessonDraft,
  GenerateExercisesPayload,
  AiStatus,
  GenerateLessonsPayload,
  ApiResponse,
  AuditLogRecord,
  Branch,
  BranchPayload,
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
  ExpenseRecord,
  FinanceSummary,
  Group,
  GroupPayload,
  HomeworkRecord,
  ManagedUser,
  PaymentRecord,
  StudentCourse,
  StudentDashboard,
  StudentLookup,
  StudentProfile,
  StudentJournal,
  StudentProgress,
  SuperAdminOverview,
  StudentCoins,
  SystemSettingRecord,
  SystemUser,
  TeacherDashboard,
  UpdateUserPayload,
  GroupJournal,
  JournalWeek,
  JournalWeekPayload,
  LearningPath,
  PathLevelDetail,
  PathLevelResult,
  HomeworkPayload,
  HomeworkSubmission,
  HomeworkSubmissions,
  ExamPayload,
  ExamResults,
  SaveExamResultsPayload,
  ExpensePayload,
  WordsProgressDto,
  LeoStoredMessage,
  ActivityPeriod,
  StudentActivity,
  LessonCourse,
  LessonCourseDetail,
  LessonCoursePayload,
  CourseLessonPayload,
  LessonExercise,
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
  studentCoins: (q: string, field: 'firstName' | 'lastName' | 'email') =>
    get<StudentCoins[]>(`/superadmin/coins?field=${field}&q=${encodeURIComponent(q)}`),
  resetCoins: (studentId: string) => post<StudentCoins>(`/superadmin/coins/${studentId}/reset`, {}),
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
  groups: () => get<Group[]>('/admin/groups'),
  createGroup: (p: GroupPayload) => post<Group>('/admin/groups', p),
  updateGroup: (id: string, p: GroupPayload) => put<Group>(`/admin/groups/${id}`, p),
  deleteGroup: (id: string) => del(`/admin/groups/${id}`),
  addMember: (groupId: string, studentId: string) => post<Group>(`/admin/groups/${groupId}/students`, { studentId }),
  removeMember: (groupId: string, studentId: string) => del<Group>(`/admin/groups/${groupId}/students/${studentId}`),
  payments: (studentId?: string) => get<PaymentRecord[]>('/admin/payments', studentId ? { studentId } : undefined),
  debtors: () => get<DebtorRecord[]>('/admin/debtors'),
  paymentTransactions: () => get<PaymentTransactionRecord[]>('/admin/payments/transactions'),
  payInvoice: (paymentId: string, p: RecordPaymentPayload) => post<PaymentRecord>(`/admin/payments/${paymentId}/pay`, p),
  payStudent: (studentId: string, p: RecordPaymentPayload) => post<StudentPaymentResult>(`/admin/students/${studentId}/pay`, p),
  expenses: () => get<ExpenseRecord[]>('/admin/expenses'),
  createExpense: (p: ExpensePayload) => post<ExpenseRecord>('/admin/expenses', p),
  updateExpense: (id: string, p: ExpensePayload) => put<ExpenseRecord>(`/admin/expenses/${id}`, p),
  deleteExpense: (id: string) => del(`/admin/expenses/${id}`),
  lessonCourses: () => get<LessonCourse[]>('/admin/lesson-courses'),
  lessonCourse: (id: string) => get<LessonCourseDetail>(`/admin/lesson-courses/${id}`),
  createLessonCourse: (p: LessonCoursePayload) => post<LessonCourse>('/admin/lesson-courses', p),
  updateLessonCourse: (id: string, p: LessonCoursePayload) => put<LessonCourse>(`/admin/lesson-courses/${id}`, p),
  deleteLessonCourse: (id: string) => del(`/admin/lesson-courses/${id}`),
  addCourseSection: (courseId: string, title: string) => post<LessonCourseDetail>(`/admin/lesson-courses/${courseId}/sections`, { title }),
  updateCourseSection: (sectionId: string, title: string) => put<LessonCourseDetail>(`/admin/lesson-courses/sections/${sectionId}`, { title }),
  deleteCourseSection: (sectionId: string) => del<LessonCourseDetail>(`/admin/lesson-courses/sections/${sectionId}`),
  addCourseLesson: (sectionId: string, p: CourseLessonPayload) => post<LessonCourseDetail>(`/admin/lesson-courses/sections/${sectionId}/lessons`, p),
  updateCourseLesson: (lessonId: string, p: CourseLessonPayload) => put<LessonCourseDetail>(`/admin/lesson-courses/lessons/${lessonId}`, p),
  setLessonExercises: (lessonId: string, exercises: LessonExercise[]) =>
    put<LessonCourseDetail>(`/admin/lesson-courses/lessons/${lessonId}/exercises`, { exercises }),
  setLessonNarration: (lessonId: string, text: string, language: AiLanguage) =>
    put<LessonCourseDetail>(`/admin/lesson-courses/lessons/${lessonId}/narration`, { text, language }),
  deleteCourseLesson: (lessonId: string) => del<LessonCourseDetail>(`/admin/lesson-courses/lessons/${lessonId}`),
  uploadLessonFile: async (lessonId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await api.post<ApiResponse<LessonCourseDetail>>(`/admin/lesson-courses/lessons/${lessonId}/files`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
    });
    return res.data.data as LessonCourseDetail;
  },
  deleteLessonFile: (fileId: string) => del<LessonCourseDetail>(`/admin/lesson-courses/files/${fileId}`),
  uploadCourseImage: async (courseId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await api.post<ApiResponse<LessonCourse>>(`/admin/lesson-courses/${courseId}/image`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
    });
    return res.data.data as LessonCourse;
  },
  removeCourseImage: (courseId: string) => del<LessonCourse>(`/admin/lesson-courses/${courseId}/image`),
};

/** Lesson attachments: downloaded with the user's token, so they open as blobs rather than plain links. */
export const lessonFilesApi = {
  blob: async (fileId: string) => (await api.get<Blob>(`/lesson-files/${fileId}`, { responseType: 'blob', timeout: 0 })).data,
  courseImage: async (courseId: string) => (await api.get<Blob>(`/lesson-course-images/${courseId}`, { responseType: 'blob', timeout: 0 })).data,
};

export const teacherApi = {
  dashboard: () => get<TeacherDashboard>('/teacher/dashboard'),
  groups: () => get<Group[]>('/teacher/groups'),
  journal: (groupId: string) => get<GroupJournal>(`/teacher/groups/${groupId}/journal`),
  journalWeek: (groupId: string, week?: number) => get<JournalWeek>(`/teacher/groups/${groupId}/journal/${week ?? 'current'}`),
  saveJournalWeek: (groupId: string, week: number, p: JournalWeekPayload) => put<JournalWeek>(`/teacher/groups/${groupId}/journal/${week}`, p),
  group: (id: string) => get<Group>(`/teacher/groups/${id}`),
  addMember: (groupId: string, studentId: string) => post<Group>(`/teacher/groups/${groupId}/students`, { studentId }),
  removeMember: (groupId: string, studentId: string) => del<Group>(`/teacher/groups/${groupId}/students/${studentId}`),
  students: () => get<StudentProfile[]>('/teacher/students'),
  student: (id: string) => get<StudentProfile>(`/teacher/students/${id}`),
  searchStudents: (q: string) => get<StudentLookup[]>('/teacher/students/search', { q }),
  homework: () => get<HomeworkRecord[]>('/teacher/homework'),
  createHomework: (p: HomeworkPayload) => post<HomeworkRecord>('/teacher/homework', p),
  updateHomework: (id: string, p: HomeworkPayload) => put<HomeworkRecord>(`/teacher/homework/${id}`, p),
  deleteHomework: (id: string) => del(`/teacher/homework/${id}`),
  homeworkSubmissions: (id: string) => get<HomeworkSubmissions>(`/teacher/homework/${id}/submissions`),
  gradeSubmission: (submissionId: string, score: number, feedback?: string) =>
    put<HomeworkSubmission>(`/teacher/homework/submissions/${submissionId}/grade`, { score, feedback }),
  exams: () => get<ExamRecord[]>('/teacher/exams'),
  createExam: (p: ExamPayload) => post<ExamRecord>('/teacher/exams', p),
  updateExam: (id: string, p: ExamPayload) => put<ExamRecord>(`/teacher/exams/${id}`, p),
  deleteExam: (id: string) => del(`/teacher/exams/${id}`),
  examResults: (id: string) => get<ExamResults>(`/teacher/exams/${id}/results`),
  saveExamResults: (id: string, p: SaveExamResultsPayload) => put<ExamResults>(`/teacher/exams/${id}/results`, p),
};

export const studentApi = {
  dashboard: () => get<StudentDashboard>('/student/dashboard'),
  activity: (period: ActivityPeriod) => get<StudentActivity>('/student/activity', { period }),
  progress: () => get<StudentProgress>('/student/progress'),
  journal: () => get<StudentJournal>('/student/journal'),
  courses: () => get<StudentCourse[]>('/student/courses'),
  coins: () => get<CoinTransaction[]>('/student/coins'),
  wallet: () => get<CoinWallet>('/student/coins/wallet'),
  convertCoins: (coins?: number) => post<CoinWallet>('/student/coins/convert', { coins }),
  payments: () => get<PaymentRecord[]>('/student/payments'),
  homework: () => get<HomeworkRecord[]>('/student/homework'),
  submitHomework: (id: string, answerText: string) => post<HomeworkRecord>(`/student/homework/${id}/submit`, { answerText }),
  submitHomeworkLevel: (id: string, levelId: string, answers: Record<string, string>) =>
    post<HomeworkRecord>(`/student/homework/${id}/levels/${levelId}/submit`, { answers }),
  exams: () => get<ExamRecord[]>('/student/exams'),
  words: () => get<WordsProgressDto>('/student/words'),
  answerWord: (word: string, known: boolean, today: string) => post<WordsProgressDto>('/student/words/answer', { word, known, today }),
  importWords: (progress: WordsProgressDto) => post<WordsProgressDto>('/student/words/import', progress),
  leoMessages: () => get<LeoStoredMessage[]>('/student/leo/messages'),
  appendLeoMessages: (messages: LeoStoredMessage[]) => post<LeoStoredMessage[]>('/student/leo/messages', { messages }),
  clearLeoMessages: () => del('/student/leo/messages'),
  learningPath: () => get<LearningPath>('/student/path'),
  pathLevel: (id: number) => get<PathLevelDetail>(`/student/path/levels/${id}`),
  completePathLevel: (id: number, mistakes: number) => post<PathLevelResult>(`/student/path/levels/${id}/complete`, { mistakes }),
  lessonCourses: () => get<LessonCourse[]>('/student/lesson-courses'),
  lessonCourse: (id: string) => get<LessonCourseDetail>(`/student/lesson-courses/${id}`),
  completeCourseLesson: (lessonId: string) => post<LessonCourseDetail>(`/student/lesson-courses/lessons/${lessonId}/complete`),
};


/** Any signed-in student: the AI tutor that explains a wrong attempt in the lesson practice. */
export const tutorApi = {
  explain: async (p: { exerciseId: string; code: string; error?: string; errorLine?: number; difference?: string; language: string }) => {
    const res = await api.post<ApiResponse<AiExplanation>>('/ai/explain', p, { timeout: 2 * 60 * 1000 });
    return res.data.data as AiExplanation;
  },
};

/** A small model on a laptop can think for a minute or two, far longer than the usual 15 s limit. */
const AI_TIMEOUT = 5 * 60 * 1000;

/** Admin and SuperAdmin: the local neural network (Ollama on the server). */
export const aiApi = {
  status: () => get<AiStatus>('/admin/ai/status'),
  chat: async (messages: AiChatMessage[], language: AiLanguage, lessonId?: string) => {
    const res = await api.post<ApiResponse<{ reply: string }>>('/admin/ai/chat', { messages, language, lessonId }, { timeout: AI_TIMEOUT });
    return (res.data.data as { reply: string }).reply;
  },
  narration: async (lessonId: string, language: AiLanguage) => {
    const res = await api.post<ApiResponse<{ text: string }>>('/admin/ai/narration', { lessonId, language }, { timeout: AI_TIMEOUT });
    return (res.data.data as { text: string }).text;
  },
  generateExercises: async (p: GenerateExercisesPayload) => {
    const res = await api.post<ApiResponse<LessonExercise[]>>('/admin/ai/generate-exercises', p, { timeout: AI_TIMEOUT });
    return res.data.data as LessonExercise[];
  },
  /** Sends a task whose model answer failed back to the AI with the error, to fix it. */
  fixExercise: async (exercise: LessonExercise, error: string, deep: boolean, language: AiLanguage) => {
    const res = await api.post<ApiResponse<LessonExercise>>('/admin/ai/fix-exercise', { exercise, error, deep, language }, { timeout: AI_TIMEOUT });
    return res.data.data as LessonExercise;
  },
  generateLessons: async (p: GenerateLessonsPayload) => {
    const res = await api.post<ApiResponse<AiLessonDraft[]>>('/admin/ai/generate-lessons', p, { timeout: AI_TIMEOUT });
    return res.data.data as AiLessonDraft[];
  },
};
