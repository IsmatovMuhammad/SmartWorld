namespace Learning.Application.DTOs.Learning;

/// <summary>A course from the Lessons page, as listed on its card.</summary>
public record LessonCourseDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string Emoji { get; init; } = string.Empty;
    public string Color { get; init; } = string.Empty;
    /// <summary>programming, cluster1 … cluster5 or languages.</summary>
    public string Category { get; init; } = string.Empty;
    /// <summary>What a student pays once to open the course, in somoni. 0: free.</summary>
    public decimal Price { get; init; }
    /// <summary>What the course and all the courses inside it cost together, in somoni. Null: no discount.</summary>
    public decimal? BundlePrice { get; init; }
    /// <summary>True when the course shows an uploaded picture (GET /api/lesson-course-images/{id}) instead of the emoji.</summary>
    public bool HasImage { get; init; }
    /// <summary>Changes whenever the picture changes, so clients can reload it.</summary>
    public string? ImageVersion { get; init; }
    public int LessonCount { get; init; }
    /// <summary>For a student: how many lessons they have finished. Always 0 for admins.</summary>
    public int CompletedLessons { get; init; }
    /// <summary>For a student: whether they have joined the course. Always false for admins.</summary>
    public bool IsEnrolled { get; init; }
    /// <summary>False: a draft that new students do not see.</summary>
    public bool IsPublished { get; init; }
    /// <summary>True for the first two weeks after the course was created.</summary>
    public bool IsNew { get; init; }
}

/// <summary>A course with its sections, each with its lessons in path order.</summary>
public record LessonCourseDetailDto : LessonCourseDto
{
    public List<CourseSectionDto> Sections { get; init; } = [];
}

/// <summary>A named part of a course ("Лекция", "Практика"…) with its own path of lessons.</summary>
public record CourseSectionDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public int OrderIndex { get; init; }
    /// <summary>"Практика с AI": its lessons have an example that the AI writes and explains.</summary>
    public bool IsAiPractice { get; init; }
    public List<CourseLessonDto> Lessons { get; init; } = [];
}

public record SaveCourseSectionRequest
{
    public string Title { get; init; } = string.Empty;
    /// <summary>Left out: stays as it is (a new section is an ordinary one).</summary>
    public bool? IsAiPractice { get; init; }
}

public record CourseLessonDto
{
    public Guid Id { get; init; }
    public string Title { get; init; } = string.Empty;
    public string Content { get; init; } = string.Empty;
    public string Emoji { get; init; } = string.Empty;
    public int OrderIndex { get; init; }
    /// <summary>For a student: whether they have finished this lesson.</summary>
    public bool IsCompleted { get; init; }
    /// <summary>For a student: the best result of the practice, 1 to 3; 0 when there is none.</summary>
    public int Stars { get; init; }
    /// <summary>
    /// For a student: the lesson stays closed until every lesson before it (earlier sections first) is finished.
    /// A closed lesson is sent without its text and files.
    /// </summary>
    public bool IsLocked { get; init; }
    public Guid SectionId { get; init; }
    public List<CourseLessonFileDto> Files { get; init; } = [];
    /// <summary>Text read aloud for the lesson ("Слушать лекцию"); empty when there is none or the lesson is locked.</summary>
    public string Narration { get; init; } = string.Empty;
    public string NarrationLanguage { get; init; } = "ru";
    /// <summary>Terminal tasks to solve before the lesson counts as learned (empty while it is locked).</summary>
    public List<LessonExerciseDto> Exercises { get; init; } = [];
}

/// <summary>A practice task of a lesson. Kind "sql", "code", "text", "choice", "word" or "sentence"; see CourseLessonExercise.</summary>
public record LessonExerciseDto
{
    public Guid Id { get; init; }
    public string Kind { get; init; } = "text";
    public string CodeLanguage { get; init; } = string.Empty;
    public string Environment { get; init; } = "editor";
    public int Difficulty { get; init; } = 1;
    public string Prompt { get; init; } = string.Empty;
    public string Setup { get; init; } = string.Empty;
    public string Solution { get; init; } = string.Empty;
    public string Hint { get; init; } = string.Empty;
}

public record SaveLessonExercise
{
    public string? Kind { get; init; }
    public string? CodeLanguage { get; init; }
    public string? Environment { get; init; }
    public int? Difficulty { get; init; }
    public string? Prompt { get; init; }
    public string? Setup { get; init; }
    public string? Solution { get; init; }
    public string? Hint { get; init; }
}

public record SaveLessonExercisesRequest
{
    public List<SaveLessonExercise> Exercises { get; init; } = [];
}

/// <summary>A file attached to a lesson. Its bytes are served by GET /api/lesson-files/{id}.</summary>
public record CourseLessonFileDto
{
    public Guid Id { get; init; }
    public string FileName { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
    public long SizeBytes { get; init; }
}

/// <summary>A lesson file opened for download.</summary>
public sealed record LessonFileContent(Stream Content, string FileName, string ContentType);

public record SaveLessonCourseRequest
{
    public string Title { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string? Emoji { get; init; }
    public string? Color { get; init; }
    /// <summary>Left out: stays as it is (a new course goes to programming).</summary>
    public string? Category { get; init; }
    /// <summary>In somoni, 0 for a free course. Left out: stays as it is (a new course gets the default price).</summary>
    public decimal? Price { get; init; }
}

/// <summary>A student has finished a lesson.</summary>
public record CompleteLessonRequest
{
    /// <summary>The result of the practice, 1 to 3; 0 for a lesson without stars.</summary>
    public int Stars { get; init; }
}

public record SaveLessonNarrationRequest
{
    public string? Text { get; init; }
    public string? Language { get; init; }
}

public record SaveCourseLessonRequest
{
    public string Title { get; init; } = string.Empty;
    public string? Content { get; init; }
    public string? Emoji { get; init; }
}
