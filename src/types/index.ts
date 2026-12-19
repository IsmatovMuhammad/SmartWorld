export type UserRole = 'SuperAdmin' | 'Admin' | 'Teacher' | 'Student';

export type LanguageCode = 'en' | 'ru' | 'tg';

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T | null;
  errors?: Record<string, string[]> | null;
}

export interface UserProfile {
  userId: string;
  profileEntityId?: string | null;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: UserRole;
  phoneNumber?: string | null;
  profileImageUrl?: string | null;
  languagePreference: number;
  branchId?: string | null;
  branchName?: string | null;
  isActive: boolean;
  totalCoins?: number | null;
  currentStreak?: number | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  user: UserProfile;
}

// ---------- Management ----------

export interface ManagedUser {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  specialization?: string | null;
  isActive: boolean;
  groupsCount: number;
  studentsCount: number;
  createdAt: string;
}

export interface CreateUserPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber?: string;
  specialization?: string;
}

export interface UpdateUserPayload {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  specialization?: string;
  isActive: boolean;
  newPassword?: string;
}

export interface SystemUser {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface StudentLookup {
  id: string;
  fullName: string;
  email: string;
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  isActive: boolean;
  studentsCount: number;
  teachersCount: number;
}

export interface BranchPayload {
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  isActive: boolean;
}

export interface Course {
  id: string;
  title: string;
  code: string;
  description?: string | null;
  levelTag: CefrLevel;
  price: number;
  durationMonths: number;
  isPublished: boolean;
  lessonsCount: number;
  groupsCount: number;
}

export interface CoursePayload {
  title: string;
  code: string;
  description?: string;
  levelTag: string;
  price: number;
  durationMonths: number;
  isPublished: boolean;
}

export interface Lesson {
  id: string;
  courseId: string;
  courseTitle: string;
  orderIndex: number;
  title: string;
  content: string;
  videoUrl?: string | null;
  estimatedMinutes: number;
  isPublished: boolean;
  isCompleted: boolean;
  completedAt?: string | null;
}

export interface LessonPayload {
  title: string;
  content: string;
  videoUrl?: string;
  estimatedMinutes: number;
  isPublished: boolean;
}

export interface GroupMember {
  studentId: string;
  fullName: string;
  email: string;
  joinedAt: string;
}

export interface Group {
  id: string;
  name: string;
  courseId: string;
  courseTitle: string;
  teacherId: string;
  teacherName: string;
  levelName: string;
  maxCapacity: number;
  studentsCount: number;
  startDate: string;
  isActive: boolean;
  members: GroupMember[];
}

export interface GroupPayload {
  name: string;
  courseId: string;
  teacherId: string;
  levelName?: string;
  maxCapacity: number;
  startDate?: string;
  isActive: boolean;
}

// ---------- Learning ----------

export interface TeacherQuestion {
  id: string;
  orderIndex: number;
  promptRu?: string | null;
  promptTg?: string | null;
  correctAnswer: string;
}

export interface TeacherExercise {
  id: string;
  title: string;
  cefrLevel: CefrLevel;
  description?: string | null;
  isPublished: boolean;
  attemptsCount: number;
  createdAt: string;
  questions: TeacherQuestion[];
}

export interface ExercisePayload {
  title: string;
  cefrLevel: string;
  description?: string;
  isPublished: boolean;
}

export interface QuestionPayload {
  promptRu?: string;
  promptTg?: string;
  correctAnswer: string;
}

export interface StudentExerciseSummary {
  id: string;
  title: string;
  cefrLevel: CefrLevel;
  description?: string | null;
  teacherName: string;
  questionsCount: number;
  attemptsCount: number;
  bestScorePercent?: number | null;
  isCompleted: boolean;
}

export interface StudentQuestion {
  id: string;
  orderIndex: number;
  promptRu?: string | null;
  promptTg?: string | null;
}

export interface StudentExercise {
  id: string;
  title: string;
  cefrLevel: CefrLevel;
  description?: string | null;
  teacherName: string;
  passThresholdPercent: number;
  isCompleted: boolean;
  questions: StudentQuestion[];
}

export interface AnswerResult {
  questionId: string;
  givenAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

export interface ExerciseResult {
  attemptId: string;
  totalQuestions: number;
  correctAnswers: number;
  scorePercent: number;
  isPassed: boolean;
  coinsAwarded: number;
  totalCoins: number;
  currentStreak: number;
  answers: AnswerResult[];
}

export interface StudentCourse {
  id: string;
  title: string;
  code: string;
  levelTag: CefrLevel;
  description?: string | null;
  groupName: string;
  teacherName: string;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
}

export interface CoinTransaction {
  id: string;
  amount: number;
  type: string;
  description: string;
  balanceAfter: number;
  createdAt: string;
}

export interface AttemptHistory {
  id: string;
  exerciseId: string;
  exerciseTitle: string;
  cefrLevel: string;
  totalQuestions: number;
  correctAnswers: number;
  scorePercent: number;
  isPassed: boolean;
  completedAt: string;
}

export interface StudentProgress {
  totalCoins: number;
  currentStreak: number;
  longestStreak: number;
  completedLessons: number;
  totalLessons: number;
  completedExercises: number;
  totalExercises: number;
  progressPercent: number;
  correctAnswers: number;
  totalAnswers: number;
  accuracyPercent: number;
  courses: StudentCourse[];
  recentAttempts: AttemptHistory[];
}

export interface StudentProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  isActive: boolean;
  groups: string[];
  progress: StudentProgress;
}

// ---------- Dashboards ----------

export interface ActivityPoint {
  date: string;
  lessonsCompleted: number;
  exercisesSubmitted: number;
}

export interface StudentDashboard {
  progress: StudentProgress;
  activity: ActivityPoint[];
  upcomingClasses: ScheduleRecord[];
  pendingHomework: HomeworkRecord[];
}

export interface RecentAttempt {
  studentName: string;
  exerciseTitle: string;
  scorePercent: number;
  isPassed: boolean;
  completedAt: string;
}

export interface TeacherDashboard {
  groupsCount: number;
  studentsCount: number;
  exercisesCount: number;
  questionsCount: number;
  attemptsCount: number;
  averageScorePercent: number;
  recentAttempts: RecentAttempt[];
}

export interface MonthlyFinance {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface FinanceSummary {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  outstandingDebt: number;
  paymentsCount: number;
  expensesCount: number;
  monthly: MonthlyFinance[];
}

export interface AdminDashboard {
  studentsCount: number;
  teachersCount: number;
  groupsCount: number;
  coursesCount: number;
  lessonsCount: number;
  finance: FinanceSummary;
}

export interface SuperAdminOverview {
  adminsCount: number;
  teachersCount: number;
  studentsCount: number;
  groupsCount: number;
  coursesCount: number;
  branchesCount: number;
  exercisesCount: number;
  finance: FinanceSummary;
}

// ---------- Read-only records ----------

export interface ScheduleRecord {
  id: string;
  groupName: string;
  courseTitle: string;
  teacherName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room?: string | null;
}

export interface AttendanceRecord {
  id: string;
  lessonDate: string;
  timeRange: string;
  groupName: string;
  studentName: string;
  status: string;
  note?: string | null;
}

export interface HomeworkRecord {
  id: string;
  title: string;
  description: string;
  groupName: string;
  dueDate: string;
  maxScore: number;
  submissionsCount: number;
  status?: string | null;
  score?: number | null;
}

export interface ExamRecord {
  id: string;
  title: string;
  courseTitle: string;
  groupName?: string | null;
  type: string;
  durationMinutes: number;
  scheduledAt: string;
  percentage?: number | null;
  isPassed?: boolean | null;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  studentName: string;
  courseTitle: string;
  totalCoursePrice: number;
  paidAmount: number;
  remainingDebt: number;
  dueDate: string;
  paidAt?: string | null;
  method: string;
  status: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string | null;
}

export interface CertificateRecord {
  id: string;
  certificateNumber: string;
  courseTitle: string;
  levelTag: string;
  issuedAt: string;
  finalScorePercent: number;
}

export interface MessageRecord {
  id: string;
  senderName: string;
  receiverName: string;
  content: string;
  isIncoming: boolean;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  userEmail?: string | null;
  action: string;
  entityName: string;
  entityId?: string | null;
  summary?: string | null;
  ipAddress?: string | null;
  timestamp: string;
}

export interface SystemSettingRecord {
  id: string;
  key: string;
  value: string;
  category: string;
  description?: string | null;
}
