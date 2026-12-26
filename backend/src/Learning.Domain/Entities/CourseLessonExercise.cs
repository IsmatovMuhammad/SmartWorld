using Learning.Domain.Common;

namespace Learning.Domain.Entities;

/// <summary>
/// A practice task a student solves after reading a lesson, before "Я выучил". SQL, Python and JavaScript run in the student's browser.
/// Kind "sql": the query runs on the tables made by <see cref="Setup"/> and must give the same rows as <see cref="Solution"/>.
/// Kind "code": a program (<see cref="CodeLanguage"/>: one of <see cref="CodeLanguages"/>) must print the same output as <see cref="Solution"/>;
/// <see cref="Setup"/> is the starter code. Kind "text": the typed answer must match one line of <see cref="Solution"/>.
/// Kind "choice": four answers, one per line in <see cref="Setup"/>; see <see cref="ChoiceAnswers"/>.
/// Kind "word": a card with a word or a term, its translation or meaning in <see cref="Solution"/> and an example in <see cref="Hint"/>.
/// Kind "sentence": a sentence to build from words; see <see cref="SentenceWords"/>.
/// </summary>
public class CourseLessonExercise : BaseEntity
{
    public const string KindSql = "sql";
    public const string KindCode = "code";
    public const string KindText = "text";
    public const string KindChoice = "choice";
    public const string KindWord = "word";
    public const string KindSentence = "sentence";

    /// <summary>Online Code Editor: one editor, the task and the expected result side by side.</summary>
    public const string EnvEditor = "editor";
    /// <summary>IDE: files, tabs, a terminal and a list of problems with line numbers.</summary>
    public const string EnvIde = "ide";
    /// <summary>Code Playground: the student changes a working example until it gives the expected result.</summary>
    public const string EnvPlayground = "playground";

    public static readonly string[] Kinds = [KindSql, KindCode, KindText, KindChoice, KindWord, KindSentence];
    /// <summary>Kinds that are run: only these have a language and an editor.</summary>
    public static readonly string[] RunnableKinds = [KindSql, KindCode];
    /// <summary>Kinds that are read aloud; their CodeLanguage is the language of the voice.</summary>
    public static readonly string[] SpokenKinds = [KindWord, KindSentence];
    public static readonly string[] SpokenLanguages = ["en", "ru", "de", "fr", "es", "it", "tr", "ar", "fa", "zh", "ko", "tg"];
    public static readonly string[] Environments = [EnvEditor, EnvIde, EnvPlayground];
    public static readonly string[] SqlDialects = ["postgresql", "mysql", "sqlite", "sqlserver", "oracle"];
    /// <summary>Run in the student's browser.</summary>
    public static readonly string[] BrowserLanguages = ["python", "javascript"];
    /// <summary>All languages of kind "code". The others are run by the server (ICodeRunner), only on localhost.</summary>
    public static readonly string[] CodeLanguages =
    [
        .. BrowserLanguages, "typescript", "csharp", "java", "cpp", "c", "go", "rust", "php", "ruby", "kotlin", "swift", "dart", "scala",
        "fsharp", "vb", "lua", "perl", "r", "julia", "haskell", "elixir", "pascal", "groovy", "bash", "powershell"
    ];

    public Guid LessonId { get; set; }
    public int OrderIndex { get; set; }
    public string Kind { get; set; } = KindText;
    /// <summary>SQL dialect for kind "sql" (postgresql, mysql, sqlite, sqlserver, oracle) or the language for kind "code".</summary>
    public string CodeLanguage { get; set; } = string.Empty;
    /// <summary>Where the student solves it: editor, ide or playground (not used for kind "text").</summary>
    public string Environment { get; set; } = EnvEditor;
    /// <summary>1 easy, 2 medium, 3 hard. The AI writes a lesson's tasks from easy to hard.</summary>
    public int Difficulty { get; set; } = 1;
    public string Prompt { get; set; } = string.Empty;
    /// <summary>SQL that creates and fills the practice tables (kind "sql") or the starter code (kind "code").</summary>
    public string Setup { get; set; } = string.Empty;
    /// <summary>The model query or program, or accepted answers one per line (kind "text").</summary>
    public string Solution { get; set; } = string.Empty;
    public string Hint { get; set; } = string.Empty;

    public CourseLesson Lesson { get; set; } = null!;
}
