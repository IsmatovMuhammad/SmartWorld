export type UserRole = 'SuperAdmin' | 'Admin' | 'Student';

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
  studentsCount: number;
  createdAt: string;
}

export interface CreateUserPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phoneNumber?: string;
  parentName?: string;
  parentPhoneNumber?: string;
  motherPhoneNumber?: string;
}

export interface UpdateUserPayload {
  firstName: string;
  lastName: string;
  phoneNumber?: string;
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

export interface Branch {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  isActive: boolean;
  studentsCount: number;
}

export interface BranchPayload {
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  isActive: boolean;
}

// ---------- Learning ----------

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
  currentStreak: number;
  longestStreak: number;
  /** Distinct learning-path levels finished, out of all levels. */
  completedLevels: number;
  totalLevels: number;
  progressPercent: number;
  correctAnswers: number;
  totalAnswers: number;
  accuracyPercent: number;
  recentAttempts: AttemptHistory[];
}

/** A course the student has joined, in the profile the admin sees. */
export interface ProfileCourse {
  courseId: string;
  title: string;
  completedLessons: number;
  lessonCount: number;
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
  progress: StudentProgress;
  somoniBalance: number;
  courses: ProfileCourse[];
  /** Only for admins. */
  totalDebt?: number | null;
  debts?: ProfileDebt[] | null;
}

// ---------- Dashboards ----------

export type ActivityPeriod = 'week' | 'month' | 'year';

export interface ActivityBucket {
  key: string;
  isPast: boolean;
  lessons: number;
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
  /** The course the student is studying the most lately; null means English. */
  mainCourseId?: string | null;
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
  /** Top-up requests that wait for an admin. */
  pendingTopUps: number;
  expensesCount: number;
  monthly: MonthlyFinance[];
}

export interface AdminDashboard {
  studentsCount: number;
  finance: FinanceSummary;
}

export interface SuperAdminOverview {
  adminsCount: number;
  studentsCount: number;
  branchesCount: number;
  finance: FinanceSummary;
}

// ---------- Read-only records ----------

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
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

export type TopUpStatus = 'Pending' | 'Approved' | 'Rejected';

/** Money a student says they sent through Alif. */
export interface TopUp {
  id: string;
  studentName: string;
  phoneNumber?: string | null;
  claimedAmount: number;
  /** What the admin found in Alif; empty until the request is approved. */
  receivedAmount?: number | null;
  transactionNumber: string;
  status: TopUpStatus;
  rejectReason?: string | null;
  createdAt: string;
}

export interface TopUpPage {
  /** Empty when topping up is closed. */
  alifNumber: string;
  somoniBalance: number;
  requests: TopUp[];
}

export interface StudentBalance {
  totalDebt: number;
  somoniBalance: number;
  movements: BalanceMovement[];
}

/** One change of the balance: plus when money came, minus when it was spent. */
export interface BalanceMovement {
  id: string;
  date: string;
  amount: number;
  /** The course the money was spent on. */
  spentOn?: string | null;
}

export interface ProfileDebt {
  paymentId: string;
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

// ---------- Courses of lessons (built by admins on the Lessons page) ----------

/** The part of the Lessons page a course is shown in. */
export type CourseCategory = 'programming' | 'cluster1' | 'cluster2' | 'cluster3' | 'cluster4' | 'cluster5' | 'languages';

export interface LessonCourse {
  id: string;
  title: string;
  description?: string | null;
  emoji: string;
  color: string;
  category?: CourseCategory;
  /** What a student pays once to open the course, in somoni. 0: free. */
  price: number;
  /** What the course and all the courses inside it cost together. Null: no discount. */
  bundlePrice?: number | null;
  /** True when the course shows an uploaded picture instead of the emoji. */
  hasImage: boolean;
  imageVersion?: string | null;
  lessonCount: number;
  /** For a student: lessons they have finished. Always 0 for admins. */
  completedLessons: number;
  /** For a student: whether they have joined the course. */
  isEnrolled?: boolean;
  /** False: a draft that new students do not see. */
  isPublished: boolean;
  /** True for the first two weeks after the course was created. */
  isNew?: boolean;
}

/** A course shown inside another one ("SQL" inside ".NET"). `id` is the link, `title` the name in this place. */
export interface IncludedCourse {
  id: string;
  title: string;
  course: LessonCourse;
}

export interface CourseLesson {
  id: string;
  title: string;
  content: string;
  emoji: string;
  orderIndex: number;
  isCompleted: boolean;
  /** For a student: the best result of the practice, 1 to 3; 0 when there is none. */
  stars: number;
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
  /** SQL dialect (postgresql, mysql, sqlite, sqlserver, oracle) or python / javascript; for "word" and "sentence" the language they are read in; empty for "text". */
  codeLanguage: string;
  environment: PracticeEnvironment;
  /** 1 easy, 2 medium, 3 hard. */
  difficulty: number;
  prompt: string;
  setup: string;
  solution: string;
  hint: string;
}

/** The text of a practice task in another language. */
export interface TaskTranslation {
  exerciseId: string;
  prompt: string;
  hint: string;
  /** One per line: the four answers of a test in the same order, or the accepted answers of a typed question. */
  answers: string;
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
  /** "Практика с AI": its lessons have an example that the AI writes and explains. */
  isAiPractice: boolean;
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
  category?: CourseCategory;
  /** In somoni; left out while the field is empty, then the price stays as it is. */
  price?: number;
}

export interface CourseLessonPayload {
  title: string;
  content?: string;
  emoji?: string;
}

// ---------------- Neural network (Gemini) ----------------

export interface AiStatus {
  available: boolean;
  model: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** What the assistant hears and says aloud: the computer has no Tajik voice. */
export type AiLanguage = 'ru' | 'en';

/** What the AI writes for students: lessons, tasks and examples. */
export type ContentLanguage = AiLanguage | 'tg';

/** One line of the assistant's history. */
export interface AiConversation {
  id: string;
  title: string;
  language: AiLanguage;
  lastMessageAt: string;
}

export interface AiConversationDetail {
  id: string;
  language: AiLanguage;
  messages: AiChatMessage[];
}

/** "choice": a test question; setup holds its four answers, one per line, and solution the right one. "word" and "sentence": see lib/studyTasks. */
export type ExerciseKind = 'sql' | 'code' | 'text' | 'choice' | 'word' | 'sentence';
/** Online Code Editor, IDE or Code Playground: where the student solves a task. */
export type PracticeEnvironment = 'editor' | 'ide' | 'playground';

export interface GenerateExercisesPayload {
  lessonId: string;
  count: number;
  kind: ExerciseKind | 'auto';
  codeLanguage?: string;
  /** Kind "auto": languages the server can run besides Python and JavaScript. */
  runnableLanguages?: string[];
  environment: PracticeEnvironment;
  startLevel: number;
  total: number;
  previous?: string[];
  setup?: string;
  /** 1 easy, 2 medium, 3 hard for every task; left out, from easy to hard. */
  difficulty?: number;
  /** The admin's wishes, for the topic and style of the tasks. */
  instruction?: string;
  deep: boolean;
  language: ContentLanguage;
}

export interface AiExplanation {
  text: string;
  line?: number | null;
}

/** What lines firstLine..lastLine of an example do. */
export interface LessonExampleStep {
  firstLine: number;
  lastLine: number;
  text: string;
}

/** The saved example of a lesson: code the AI wrote from the lecture, explained step by step. */
export interface LessonExample {
  lessonId: string;
  language: string;
  /** A SQL dialect, python, javascript, or "text" when the lesson is not about code. */
  codeLanguage: string;
  setup: string;
  code: string;
  steps: LessonExampleStep[];
}

/** A lesson suggested by the neural network, reviewed by the admin before it is added. */
export interface AiLessonDraft {
  title: string;
  content: string;
}

export interface GenerateLessonsPayload {
  sourceLessonId?: string;
  sourceText?: string;
  /** The category of the open course, for a typed topic. */
  category?: CourseCategory;
  instruction?: string;
  /** How many lessons; left out, the AI decides from the material. */
  count?: number;
  /** Let the model think first: slower, better lessons (on by default). */
  deep?: boolean;
  language: ContentLanguage;
}
