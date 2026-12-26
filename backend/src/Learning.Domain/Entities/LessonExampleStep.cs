namespace Learning.Domain.Entities;

/// <summary>One step of the explanation: what lines FirstLine..LastLine of the example do.</summary>
public class LessonExampleStep
{
    public int FirstLine { get; set; }
    public int LastLine { get; set; }
    public string Text { get; set; } = string.Empty;
}
