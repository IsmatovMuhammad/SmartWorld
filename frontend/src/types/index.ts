export type UserRole = 'SuperAdmin' | 'Admin' | 'Teacher' | 'Student';

export type LanguageCode = 'en' | 'ru' | 'tg';

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T | null;
  errors?: Record<string, string[]> | null;
  /** Stable error code to translate, e.g. "email_exists". */
  errorCode?: string | null;
  errorArgs?: Record<string, string> | null;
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
  parentName?: string | null;
  parentPhoneNumber?: string | null;
  motherPhoneNumber?: string | null;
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
  parentName?: string;
  parentPhoneNumber?: string;
  motherPhoneNumber?: string;
}

export interface UpdateUserPayload {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  specialization?: string;
  parentName?: string;
  parentPhoneNumber?: string;
  motherPhoneNumber?: string;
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
  groupsCount: number;
  color: string;
  levels: CourseLevelItem[];
}

export interface CourseLevelItem {
  id: string;
  orderIndex: number;
  /** null = default name, shown translated as "Level {n}" */
  title?: string | null;
}

export interface CoursePayload {
  title: string;
  code: string;
  description?: string;
  levelTag: string;
  price: number;
  durationMonths: number;
  isPublished: boolean;
  color: string;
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
  courseColor: string;
  teacherId: string;
  teacherName: string;
  levelName: string;
  branchId?: string | null;
  branchName?: string | null;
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
  branchId?: string | null;
  maxCapacity: number;
  startDate?: string;
  isActive: boolean;
}

// ---------- Learning ----------

export interface StudentCourse {
  id: string;
  title: string;
  code: string;
  levelTag: CefrLevel;
  color: string;
  description?: string | null;
  groupName: string;
  teacherName: string;
  /** Learning-path levels of the course's CEFR level. */
  totalLevels: number;
  completedLevels: number;
  progressPercent: number;
}

export interface CoinTransaction {
  id: string;
  amount: number;
  type: string;
  description: string;
  referenceTitle?: string | null;
  balanceAfter: number;
  createdAt: string;
}

/** One finished learning-path level. */
export interface AttemptHistory {
  id: string;
  levelId: number;
  title: string;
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
  /** Distinct learning-path levels finished, out of all levels. */
  completedLevels: number;
  totalLevels: number;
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
  joinedAt: string;
  parentName?: string | null;
  parentPhoneNumber?: string | null;
  motherPhoneNumber?: string | null;
  groups: ProfileGroup[];
  progress: StudentProgress;
  /** Only for admins. */
  totalDebt?: number | null;
  debts?: ProfileDebt[] | null;
}

export interface ProfileGroup {
  groupId: string;
  groupName: string;
  courseTitle: string;
  courseColor: string;
  level: string;
  teacherName: string;
  joinedAt: string;
}

// ---------- Dashboards ----------

export type ActivityPeriod = 'week' | 'month' | 'year';

export interface ActivityBucket {
  key: string;
  isPast: boolean;
  lessons: number;
  homework: number;
  total: number;
}

export interface StudentActivity {
  period: ActivityPeriod;
  from: string;
  to: string;
  buckets: ActivityBucket[];
  total: number;
  previousTotal: number;
  activeDays: number;
}

/** One turn of a speaking-practice chat with Leo. */
export interface LeoChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StudentDashboard {
  progress: StudentProgress;
  pendingHomework: HomeworkRecord[];
}

export interface RecentSubmission {
  studentName: string;
  homeworkTitle: string;
  status: string;
  score?: number | null;
  maxScore: number;
  submittedAt: string;
}

export interface TeacherDashboard {
  groupsCount: number;
  studentsCount: number;
  homeworkCount: number;
  /** Submissions waiting for the teacher's grade. */
  toReviewCount: number;
  gradedCount: number;
  recentSubmissions: RecentSubmission[];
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
  finance: FinanceSummary;
}

/** Groups and courses of one branch; branchId null = without a branch. */
export interface BranchGroups {
  branchId: string | null;
  name: string | null;
  groupsCount: number;
  coursesCount: number;
}

export interface SuperAdminOverview {
  adminsCount: number;
  teachersCount: number;
  studentsCount: number;
  groupsCount: number;
  coursesCount: number;
  branchesCount: number;
  branches?: BranchGroups[];
  finance: FinanceSummary;
}

// ---------- Read-only records ----------

export interface HomeworkRecord {
  id: string;
  title: string;
  description: string;
  groupId: string;
  groupName: string;
  dueDate: string;
  maxScore: number;
  submissionsCount: number;
  status?: string | null;
  score?: number | null;
  answerText?: string | null;
  teacherFeedback?: string | null;
  /** Levels of the homework. A student only gets the questions of levels that are open. */
  levels?: HomeworkLevel[];
  levelsTotal?: number;
  /** For students: finished levels. */
  levelsDone?: number;
}

export interface HomeworkLevel {
  id: string;
  title: string;
  /** Empty for a student while the level is locked; correctAnswer is only sent to the teacher. */
  questions: HomeworkQuestion[];
  questionsCount: number;
  completed: boolean;
  locked: boolean;
  correct?: number | null;
}

export interface HomeworkQuestion {
  id: string;
  prompt: string;
  /** Teacher, or a student's finished level. */
  correctAnswer?: string | null;
  given?: string | null;
  isCorrect?: boolean | null;
}

export interface HomeworkQuestionInput {
  id?: string;
  prompt: string;
  correctAnswer: string;
}

export interface HomeworkLevelInput {
  id?: string;
  title: string;
  questions: HomeworkQuestionInput[];
}

export interface ExamRecord {
  id: string;
  title: string;
  courseTitle: string;
  groupId?: string | null;
  groupName?: string | null;
  description?: string | null;
  passingScorePercent: number;
  resultsCount: number;
  type: string;
  durationMinutes: number;
  scheduledAt: string;
  percentage?: number | null;
  isPassed?: boolean | null;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  groupName?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  totalCoursePrice: number;
  paidAmount: number;
  remainingDebt: number;
  dueDate: string;
  paidAt?: string | null;
  method: string;
  status: string;
  daysOverdue: number;
}

export interface DebtorRecord {
  studentId: string;
  studentName: string;
  email?: string | null;
  phoneNumber?: string | null;
  parentPhoneNumber?: string | null;
  motherPhoneNumber?: string | null;
  groups: string[];
  totalDebt: number;
  unpaidMonths: number;
  oldestDueDate: string;
  daysOverdue: number;
  somoniBalance: number;
  invoices: PaymentRecord[];
}

export interface PaymentTransactionRecord {
  id: string;
  studentId: string;
  studentName: string;
  paymentId?: string | null;
  periodLabel?: string | null;
  amount: number;
  source: 'Admin' | 'Coins' | 'Balance' | string;
  method: string;
  paidAt: string;
  notes?: string | null;
}

export interface RecordPaymentPayload {
  amount: number;
  method: string;
  notes?: string;
}

export interface StudentPaymentResult {
  received: number;
  appliedToDebt: number;
  addedToBalance: number;
  remainingDebt: number;
  somoniBalance: number;
}

export interface CoinWallet {
  coins: number;
  somoniPerCoin: number;
  somoniValue: number;
  somoniBalance: number;
  totalDebt: number;
}

export interface ProfileDebt {
  paymentId: string;
  courseTitle: string;
  totalCoursePrice: number;
  paidAmount: number;
  remainingDebt: number;
  status: string;
  periodStart?: string | null;
  dueDate: string;
}

export interface ExpenseRecord {
  id: string;
  branchId?: string | null;
  branchName?: string | null;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string | null;
}

// ---------- Writing records ----------

export interface HomeworkPayload {
  groupId: string;
  title: string;
  description?: string;
  dueDate: string;
  maxScore: number;
  levels?: HomeworkLevelInput[];
}

export interface HomeworkSubmission {
  id?: string | null;
  studentId: string;
  studentName: string;
  answerText?: string | null;
  levelsDone?: number;
  levelsTotal?: number;
  correctAnswers?: number;
  totalQuestions?: number;
  levels?: HomeworkLevelResult[];
  submittedAt?: string | null;
  score?: number | null;
  teacherFeedback?: string | null;
  status: string;
}

export interface HomeworkLevelResult {
  levelId: string;
  title: string;
  completed: boolean;
  correct: number;
  total: number;
  items: Array<{ prompt: string; given?: string | null; correctAnswer: string; isCorrect: boolean }>;
}

export interface HomeworkSubmissions {
  homeworkId: string;
  title: string;
  maxScore: number;
  dueDate: string;
  levelsTotal?: number;
  students: HomeworkSubmission[];
}

export interface ExamPayload {
  groupId: string;
  title: string;
  description?: string;
  type: string;
  durationMinutes: number;
  passingScorePercent: number;
  scheduledAt: string;
}

export interface ExamResultRow {
  studentId: string;
  studentName: string;
  score?: number | null;
  maxScore?: number | null;
  percentage?: number | null;
  isPassed?: boolean | null;
  remarks?: string | null;
}

export interface ExamResults {
  examId: string;
  title: string;
  passingScorePercent: number;
  students: ExamResultRow[];
}

export interface SaveExamResultsPayload {
  maxScore: number;
  results: Array<{ studentId: string; score: number | null; remarks?: string | null }>;
}

export interface ExpensePayload {
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  description?: string;
  branchId?: string | null;
}

export interface WordsProgressDto {
  cards: Record<string, { box: number; due: string }>;
  days: string[];
}

export interface LeoStoredMessage {
  id?: string | null;
  role: 'user' | 'assistant';
  content: string;
  say?: string | null;
  createdAt?: string | null;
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

export interface StudentCoins {
  studentId: string;
  fullName: string;
  email: string;
  coins: number;
  somoniPerCoin: number;
  somoni: number;
}

export interface SystemSettingRecord {
  id: string;
  key: string;
  value: string;
  category: string;
  description?: string | null;
}

// ---------- Learning path (Duolingo-style levels, served by /student/path) ----------

/** Text in the student's own language: Tajik or Russian. */
export interface PathNative {
  tg: string;
  ru: string;
}

export interface LocalizedText extends PathNative {
  en: string;
}

export type PathExercise =
  /** "Which one is «boy»?": pick the English word with its picture. `answer` is one of the options' `en`. */
  | { kind: 'picture'; prompt: PathNative; options: { en: string; emoji: string }[]; answer: string }
  /** Build the English sentence from word tiles. Tiles are the answer's words plus `extra`. */
  | { kind: 'build'; native: PathNative; answer: string; extra: string[] }
  /** Hear English, pick what was said. The first option is the right one; options are shuffled on screen. */
  | { kind: 'listen'; options: string[] }
  /** Tap the English word and its translation. */
  | { kind: 'match'; pairs: { en: string; native: PathNative }[] }
  /** Read English, pick the right translation. The first option is the right one. */
  | { kind: 'translate'; en: string; options: PathNative[] };

export interface PathLevelSummary {
  id: number;
  emoji: string;
  title: LocalizedText;
  requiredXp: number;
  exerciseCount: number;
  isUnlocked: boolean;
  isCompleted: boolean;
  timesCompleted: number;
}

export interface PathSection {
  key: string;
  cefr: string;
  name: string;
  subtitle: LocalizedText;
  color: string;
  shadow: string;
  requiredXp: number;
  isUnlocked: boolean;
  completedLevels: number;
  levels: PathLevelSummary[];
}

export interface LearningPath {
  totalXp: number;
  completedLevels: number;
  totalLevels: number;
  levelXp: number;
  perfectBonusXp: number;
  sections: PathSection[];
}

export interface PathLevelDetail {
  id: number;
  emoji: string;
  title: LocalizedText;
  sectionKey: string;
  sectionName: string;
  color: string;
  shadow: string;
  levelXp: number;
  perfectBonusXp: number;
  exercises: PathExercise[];
}

export interface PathLevelResult {
  xpEarned: number;
  totalXp: number;
  isFirstCompletion: boolean;
  newlyUnlockedLevelIds: number[];
}

// ---------- Journal ----------

export interface JournalStudent {
  studentId: string;
  name: string;
}

export interface JournalEntry {
  studentId: string;
  week: number;
  score: number;
  comment?: string | null;
}

/** Teacher: the whole gradebook of one group. */
export interface GroupJournal {
  groupId: string;
  groupName: string;
  currentWeek: number;
  students: JournalStudent[];
  entries: JournalEntry[];
}

export interface JournalDay {
  /** yyyy-MM-dd */
  date: string;
  present: boolean;
  /** 1–5; null when not marked. */
  score?: number | null;
  comment?: string | null;
}

export interface JournalRow {
  studentId: string;
  name: string;
  days: JournalDay[];
  bonus: number;
  exam?: number | null;
  total?: number | null;
}

/** Teacher: one week of the journal as a grid. */
export interface JournalWeek {
  groupId: string;
  groupName: string;
  week: number;
  currentWeek: number;
  weekStart: string;
  days: string[];
  today: string;
  maxDayScore: number;
  maxExam: number;
  maxBonus: number;
  rows: JournalRow[];
}

export interface JournalWeekPayload {
  rows: Array<{ studentId: string; days: JournalDay[]; bonus: number; exam: number | null }>;
}

export interface StudentJournalWeek {
  week: number;
  weekStart: string;
  score?: number | null;
  comment?: string | null;
  bonus: number;
  exam?: number | null;
  days: JournalDay[];
  groupAverage?: number | null;
}

export interface StudentJournalGroup {
  groupId: string;
  groupName: string;
  teacherName: string;
  currentWeek: number;
  weeks: StudentJournalWeek[];
}

export interface StudentJournal {
  groups: StudentJournalGroup[];
}

// ---------- Courses of lessons (built by admins on the Lessons page) ----------

export interface LessonCourse {
  id: string;
  title: string;
  description?: string | null;
  emoji: string;
  color: string;
  /** True when the course shows an uploaded picture instead of the emoji. */
  hasImage: boolean;
  imageVersion?: string | null;
  lessonCount: number;
  /** For a student: lessons they have finished. Always 0 for admins. */
  completedLessons: number;
}

export interface CourseLesson {
  id: string;
  title: string;
  content: string;
  emoji: string;
  orderIndex: number;
  isCompleted: boolean;
  /** For a student: closed until every earlier lesson is finished; sent without text and files. */
  isLocked: boolean;
  sectionId: string;
  files: CourseLessonFile[];
  /** Text the lecture is read aloud with ("Слушать лекцию"); empty when there is none. */
  narration: string;
  narrationLanguage: AiLanguage;
  /** Terminal tasks to solve before "Я выучил"; empty while the lesson is locked. */
  exercises: LessonExercise[];
}

/**
 * A practice task of a lesson; everything runs in the student's browser.
 * "sql": the query (in the dialect codeLanguage) runs on the tables made by setup and must return the same rows as solution.
 * "code": the program (python or javascript; setup is the starter code) must print the same output as solution.
 * "text": the typed answer must match a line of solution.
 */
export interface LessonExercise {
  id?: string;
  kind: ExerciseKind;
  /** SQL dialect (postgresql, mysql, sqlite, sqlserver, oracle) or python / javascript; empty for "text". */
  codeLanguage: string;
  environment: PracticeEnvironment;
  /** 1 easy, 2 medium, 3 hard. */
  difficulty: number;
  prompt: string;
  setup: string;
  solution: string;
  hint: string;
}

export interface CourseLessonFile {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

/** A named part of a course ("Лекция", "Практика"…) with its own path of lessons. */
export interface CourseSection {
  id: string;
  title: string;
  orderIndex: number;
  lessons: CourseLesson[];
}

export interface LessonCourseDetail extends LessonCourse {
  sections: CourseSection[];
}

export interface LessonCoursePayload {
  title: string;
  description?: string;
  emoji?: string;
  color?: string;
}

export interface CourseLessonPayload {
  title: string;
  content?: string;
  emoji?: string;
}

// ---------------- Local neural network (Ollama) ----------------

export interface AiStatus {
  available: boolean;
  model: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type AiLanguage = 'ru' | 'en';

export type ExerciseKind = 'sql' | 'code' | 'text';
/** Online Code Editor, IDE or Code Playground: where the student solves a task. */
export type PracticeEnvironment = 'editor' | 'ide' | 'playground';

export interface GenerateExercisesPayload {
  lessonId: string;
  count: number;
  kind: ExerciseKind | 'auto';
  codeLanguage?: string;
  environment: PracticeEnvironment;
  startLevel: number;
  total: number;
  previous?: string[];
  setup?: string;
  deep: boolean;
  language: AiLanguage;
}

export interface AiExplanation {
  text: string;
  line?: number | null;
}

/** A lesson suggested by the neural network, reviewed by the admin before it is added. */
export interface AiLessonDraft {
  title: string;
  content: string;
}

export interface GenerateLessonsPayload {
  sourceLessonId?: string;
  sourceText?: string;
  instruction?: string;
  /** How many lessons; left out, the AI decides from the material. */
  count?: number;
  /** Let the model think first: slower, better lessons (on by default). */
  deep?: boolean;
  language: AiLanguage;
}
