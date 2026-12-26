import { api } from './axios';
import type {
  AdminDashboard,
  AiChatMessage,
  AiConversation,
  AiConversationDetail,
  AiLanguage,
  ContentLanguage,
  AiExplanation,
  TaskTranslation,
  AiLessonDraft,
  GenerateExercisesPayload,
  AiStatus,
  GenerateLessonsPayload,
  IncludedCourse,
  ApiResponse,
  AuditLogRecord,
  Branch,
  BranchPayload,
  DebtorRecord,
  PaymentTransactionRecord,
  RecordPaymentPayload,
  StudentPaymentResult,
  CreateUserPayload,
  ExpenseRecord,
  FinanceSummary,
  ManagedUser,
  PaymentRecord,
  StudentDashboard,
  StudentProfile,
  StudentProgress,
  SuperAdminOverview,
  StudentBalance,
  SystemUser,
  UpdateUserPayload,
  LearningPath,
  PathLevelDetail,
  PathLevelResult,
  ExpensePayload,
  WordsProgressDto,
  LeoStoredMessage,
  ActivityPeriod,
  StudentActivity,
  LessonCourse,
  LessonCourseDetail,
  LessonCoursePayload,
  TopUp,
  TopUpPage,
  CourseLessonPayload,
  LessonExercise,
  LessonExample,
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
  payments: (studentId?: string) => get<PaymentRecord[]>('/admin/payments', studentId ? { studentId } : undefined),
  debtors: () => get<DebtorRecord[]>('/admin/debtors'),
  paymentTransactions: () => get<PaymentTransactionRecord[]>('/admin/payments/transactions'),
  payInvoice: (paymentId: string, p: RecordPaymentPayload) => post<PaymentRecord>(`/admin/payments/${paymentId}/pay`, p),
  payStudent: (studentId: string, p: RecordPaymentPayload) => post<StudentPaymentResult>(`/admin/students/${studentId}/pay`, p),
  topUps: () => get<TopUp[]>('/admin/top-ups'),
  approveTopUp: (id: string, receivedAmount: number) => post<TopUp[]>(`/admin/top-ups/${id}/approve`, { receivedAmount }),
  rejectTopUp: (id: string, reason?: string) => post<TopUp[]>(`/admin/top-ups/${id}/reject`, { reason }),
  expenses: () => get<ExpenseRecord[]>('/admin/expenses'),
  createExpense: (p: ExpensePayload) => post<ExpenseRecord>('/admin/expenses', p),
  updateExpense: (id: string, p: ExpensePayload) => put<ExpenseRecord>(`/admin/expenses/${id}`, p),
  deleteExpense: (id: string) => del(`/admin/expenses/${id}`),
  lessonCourses: () => get<LessonCourse[]>('/admin/lesson-courses'),
  lessonCourse: (id: string) => get<LessonCourseDetail>(`/admin/lesson-courses/${id}`),
  createLessonCourse: (p: LessonCoursePayload) => post<LessonCourse>('/admin/lesson-courses', p),
  updateLessonCourse: (id: string, p: LessonCoursePayload) => put<LessonCourse>(`/admin/lesson-courses/${id}`, p),
  setCoursePublished: (id: string, isPublished: boolean) => put<{ id: string; isPublished: boolean }>(`/admin/lesson-courses/${id}/published`, { isPublished }),
  reorderLessonCourses: (ids: string[]) => put<LessonCourse[]>('/admin/lesson-courses/order', { ids }),
  deleteLessonCourse: (id: string) => del(`/admin/lesson-courses/${id}`),
  courseIncludes: (courseId: string) => get<IncludedCourse[]>(`/admin/lesson-courses/${courseId}/includes`),
  addCourseInclude: (courseId: string, childId: string, title: string) =>
    post<IncludedCourse[]>(`/admin/lesson-courses/${courseId}/includes`, { courseId: childId, title }),
  renameCourseInclude: (includeId: string, title: string) => put<IncludedCourse[]>(`/admin/lesson-courses/includes/${includeId}`, { title }),
  reorderCourseIncludes: (courseId: string, ids: string[]) => put<IncludedCourse[]>(`/admin/lesson-courses/${courseId}/includes/order`, { ids }),
  /** price: null takes the discount away. */
  setBundlePrice: (courseId: string, price: number | null) => put<LessonCourseDetail>(`/admin/lesson-courses/${courseId}/bundle-price`, { price }),
  removeCourseInclude: (includeId: string) => del<IncludedCourse[]>(`/admin/lesson-courses/includes/${includeId}`),
  addCourseSection: (courseId: string, title: string, isAiPractice: boolean) => post<LessonCourseDetail>(`/admin/lesson-courses/${courseId}/sections`, { title, isAiPractice }),
  updateCourseSection: (sectionId: string, title: string, isAiPractice: boolean) => put<LessonCourseDetail>(`/admin/lesson-courses/sections/${sectionId}`, { title, isAiPractice }),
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

export const studentApi = {
  dashboard: () => get<StudentDashboard>('/student/dashboard'),
  activity: (period: ActivityPeriod) => get<StudentActivity>('/student/activity', { period }),
  progress: () => get<StudentProgress>('/student/progress'),
  balance: () => get<StudentBalance>('/student/balance'),
  payments: () => get<PaymentRecord[]>('/student/payments'),
  topUps: () => get<TopUpPage>('/student/top-ups'),
  createTopUp: (p: { amount: number; transactionNumber: string }) => post<TopUpPage>('/student/top-ups', p),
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
  courseIncludes: (courseId: string) => get<IncludedCourse[]>(`/student/lesson-courses/${courseId}/includes`),
  /** price: what the student saw and agreed to; the server takes it from the balance once. */
  enrollInCourse: (courseId: string, price: number) => post<LessonCourseDetail>(`/student/lesson-courses/${courseId}/enroll`, { price }),
  /** Buys the course and all the courses inside it for the lower price. */
  buyBundle: (courseId: string, price: number) => post<LessonCourseDetail>(`/student/lesson-courses/${courseId}/bundle`, { price }),
  completeCourseLesson: (lessonId: string, stars = 0) => post<LessonCourseDetail>(`/student/lesson-courses/lessons/${lessonId}/complete`, { stars }),
};


/** Any signed-in student: the AI tutor that explains a wrong attempt in the lesson practice. */
/** Programs in the languages the browser cannot run; the server runs them, only on localhost. */
export const codeApi = {
  languages: () => get<{ id: string; installed: boolean }[]>('/code/languages'),
  run: async (language: string, code: string) =>
    (await api.post<ApiResponse<{ output: string; error: string; errorLine?: number | null }>>('/code/run', { language, code }, { timeout: 2 * 60 * 1000 })).data.data!,
};

export const tutorApi = {
  explain: async (p: { exerciseId: string; code: string; error?: string; errorLine?: number; difference?: string; language: string }) => {
    const res = await api.post<ApiResponse<AiExplanation>>('/ai/explain', p, { timeout: 2 * 60 * 1000 });
    return res.data.data as AiExplanation;
  },
  /** The lesson's tasks in another language; the first student who asks waits while the AI translates them. */
  translateTasks: async (lessonId: string, language: ContentLanguage) => {
    const res = await api.post<ApiResponse<TaskTranslation[]>>(`/ai/lessons/${lessonId}/exercises/translation`, { language }, { timeout: AI_TIMEOUT });
    return res.data.data as TaskTranslation[];
  },
  /** The lesson's saved example; the first student of a lesson waits while the AI writes it. */
  openExample: async (lessonId: string, language: string) => {
    const res = await api.post<ApiResponse<LessonExample>>(`/ai/lessons/${lessonId}/example`, { language }, { timeout: AI_TIMEOUT });
    return res.data.data as LessonExample;
  },
  /** The voice that explains the example, a WAV file. The first time the AI makes it, which takes a minute or two. */
  exampleVoice: async (lessonId: string, language: string) =>
    (await api.get<Blob>(`/ai/lessons/${lessonId}/example/voice`, { params: { language }, responseType: 'blob', timeout: AI_TIMEOUT })).data,
  /** The student did not understand a line: the AI explains it from its saved explanation. */
  askExample: async (lessonId: string, language: string, question: string, line: number) => {
    const res = await api.post<ApiResponse<{ reply: string }>>(`/ai/lessons/${lessonId}/example/ask`, { language, question, line }, { timeout: AI_TIMEOUT });
    return (res.data.data as { reply: string }).reply;
  },
};

/** Writing lessons and tasks can take minutes. The same limit is in nginx.conf. */
const AI_TIMEOUT = 10 * 60 * 1000;

/** Admin and SuperAdmin: the neural network (Gemini). */
export const aiApi = {
  status: () => get<AiStatus>('/admin/ai/status'),
  conversations: () => get<AiConversation[]>('/admin/ai/conversations'),
  conversation: (id: string) => get<AiConversationDetail>(`/admin/ai/conversations/${id}`),
  createConversation: (question: string, language: AiLanguage) => post<AiConversation>('/admin/ai/conversations', { question, language }),
  deleteConversation: (id: string) => del(`/admin/ai/conversations/${id}`),
  /** The last question and its answer are saved to the conversation. With lessonId the AI reads that lesson (text and PDF) first. */
  chat: async (messages: AiChatMessage[], language: AiLanguage, conversationId: string, lessonId?: string) => {
    const res = await api.post<ApiResponse<{ reply: string }>>('/admin/ai/chat', { messages, language, conversationId, lessonId }, { timeout: AI_TIMEOUT });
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
  fixExercise: async (exercise: LessonExercise, error: string, deep: boolean, language: ContentLanguage) => {
    const res = await api.post<ApiResponse<LessonExercise>>('/admin/ai/fix-exercise', { exercise, error, deep, language }, { timeout: AI_TIMEOUT });
    return res.data.data as LessonExercise;
  },
  lessonExample: (lessonId: string, language: string) => get<LessonExample | null>(`/admin/ai/lessons/${lessonId}/example`, { language }),
  writeLessonExample: async (lessonId: string, language: string) => {
    const res = await api.post<ApiResponse<LessonExample>>(`/admin/ai/lessons/${lessonId}/example`, { language }, { timeout: AI_TIMEOUT });
    return res.data.data as LessonExample;
  },
  deleteLessonExample: (lessonId: string, language: string) => del(`/admin/ai/lessons/${lessonId}/example?language=${language}`),
  generateLessons: async (p: GenerateLessonsPayload) => {
    const res = await api.post<ApiResponse<AiLessonDraft[]>>('/admin/ai/generate-lessons', p, { timeout: AI_TIMEOUT });
    return res.data.data as AiLessonDraft[];
  },
};
