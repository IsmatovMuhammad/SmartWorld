namespace SmartWorld.Application.DTOs.Journal;

public record JournalStudentDto
{
    public Guid StudentId { get; init; }
    public string Name { get; init; } = string.Empty;
}

public record JournalEntryDto
{
    public Guid StudentId { get; init; }
    public int Week { get; init; }
    public int Score { get; init; }
    public string? Comment { get; init; }
}

/// <summary>Teacher: the whole gradebook of one group (every student, every week).</summary>
public record GroupJournalDto
{
    public Guid GroupId { get; init; }
    public string GroupName { get; init; } = string.Empty;
    /// <summary>Weeks since the group started (at least 1): the newest week a teacher can mark.</summary>
    public int CurrentWeek { get; init; }
    public List<JournalStudentDto> Students { get; init; } = [];
    public List<JournalEntryDto> Entries { get; init; } = [];
}

public record JournalDayDto
{
    public DateOnly Date { get; init; }
    public bool Present { get; init; }
    /// <summary>Mark from 1 to 5; null when not marked.</summary>
    public int? Score { get; init; }
    public string? Comment { get; init; }
}

public record JournalRowDto
{
    public Guid StudentId { get; init; }
    public string Name { get; init; } = string.Empty;
    /// <summary>One item per lesson day of the week, in order (Monday to Friday).</summary>
    public List<JournalDayDto> Days { get; init; } = [];
    public int Bonus { get; init; }
    public int? Exam { get; init; }
    /// <summary>The week's total; null while nothing is marked.</summary>
    public int? Total { get; init; }
}

/// <summary>Teacher: one week of the journal as a grid of students and lesson days.</summary>
public record JournalWeekDto
{
    public Guid GroupId { get; init; }
    public string GroupName { get; init; } = string.Empty;
    public int Week { get; init; }
    public int CurrentWeek { get; init; }
    public DateOnly WeekStart { get; init; }
    public List<DateOnly> Days { get; init; } = [];
    /// <summary>Today; lesson days after it cannot be marked yet.</summary>
    public DateOnly Today { get; init; }
    public int MaxDayScore { get; init; }
    public int MaxExam { get; init; }
    public int MaxBonus { get; init; }
    public List<JournalRowDto> Rows { get; init; } = [];
}

public record SaveJournalDay
{
    public DateOnly Date { get; init; }
    public bool Present { get; init; }
    public int? Score { get; init; }
    public string? Comment { get; init; }
}

public record SaveJournalRow
{
    public Guid StudentId { get; init; }
    public List<SaveJournalDay> Days { get; init; } = [];
    public int Bonus { get; init; }
    public int? Exam { get; init; }
}

public record SaveJournalWeekRequest
{
    public List<SaveJournalRow> Rows { get; init; } = [];
}

public record StudentJournalWeekDto
{
    public int Week { get; init; }
    /// <summary>The student's own mark; null when the teacher has not marked this week.</summary>
    public int? Score { get; init; }
    public string? Comment { get; init; }
    public int Bonus { get; init; }
    public int? Exam { get; init; }
    public DateOnly WeekStart { get; init; }
    /// <summary>The student's own lesson days of the week.</summary>
    public List<JournalDayDto> Days { get; init; } = [];
    /// <summary>Average mark of the whole group for the week (other students' marks are never sent).</summary>
    public int? GroupAverage { get; init; }
}

public record StudentJournalGroupDto
{
    public Guid GroupId { get; init; }
    public string GroupName { get; init; } = string.Empty;
    public string TeacherName { get; init; } = string.Empty;
    public int CurrentWeek { get; init; }
    public List<StudentJournalWeekDto> Weeks { get; init; } = [];
}

public record StudentJournalDto
{
    public List<StudentJournalGroupDto> Groups { get; init; } = [];
}
