using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

/// <summary>
/// A practice task a student solves after reading a lesson, before "Я выучил". Everything runs in the student's browser.
/// Kind "sql": the query runs on the tables made by <see cref="Setup"/> and must give the same rows as <see cref="Solution"/>.
/// Kind "code": a program (<see cref="CodeLanguage"/> python or javascript) must print the same output as <see cref="Solution"/>;
/// <see cref="Setup"/> is the starter code. Kind "text": the typed answer must match one line of <see cref="Solution"/>.
/// </summary>
public class CourseLessonExercise : BaseEntity
{
    public const string KindSql = "sql";
    public const string KindCode = "code";
    public const string KindText = "text";

    /// <summary>Online Code Editor: one editor, the task and the expected result side by side.</summary>
    public const string EnvEditor = "editor";
    /// <summary>IDE: files, tabs, a terminal and a list of problems with line numbers.</summary>
    public const string EnvIde = "ide";
    /// <summary>Code Playground: free experiments; the task counts once the code runs without errors.</summary>
    public const string EnvPlayground = "playground";

    public static readonly string[] Kinds = [KindSql, KindCode, KindText];
    public static readonly string[] Environments = [EnvEditor, EnvIde, EnvPlayground];
    public static readonly string[] SqlDialects = ["postgresql", "mysql", "sqlite", "sqlserver", "oracle"];
    public static readonly string[] CodeLanguages = ["python", "javascript"];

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
