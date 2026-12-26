using Learning.Domain.Entities;

namespace Learning.Infrastructure.Services;

/// <summary>
/// What the neural network must know about the part of the Lessons page a course is in. Programming has its own code
/// tasks and needs nothing here. The clusters and languages share one shape of lesson and practice (<see cref="StudyRules"/>);
/// only the subject differs.
/// </summary>
public static class SubjectRules
{
    private const string LessonShape =
        "Every lesson has the same parts in this order, each with a short heading: what the student will be able to do; the main idea in simple words; " +
        "5-8 things to remember, each with its meaning; an example worked out step by step; a mistake that is often made; a summary in 2-3 lines. " +
        "Write warmly and simply, in short paragraphs, with examples from everyday life. " +
        "Give every part as one item of \"parts\": heading is 1-5 words; text is the explanation; items are the things to remember or the steps of the example, one per item " +
        "(a word, then \" — \", then its meaning), and empty for the other parts; numbered is true only for steps. ";

    private static readonly Dictionary<string, string> ClusterSubjects = new()
    {
        ["cluster1"] = "natural and technical sciences (mathematics, physics, chemistry)",
        ["cluster2"] = "economics and geography (mathematics, geography, foreign language)",
        ["cluster3"] = "philology, education and arts (language, literature, history)",
        ["cluster4"] = "social studies and law (history, human and society, law)",
        ["cluster5"] = "medicine, biology and sport (biology, chemistry, physics)"
    };

    /// <summary>Only programming courses have code, SQL and the AI practice with an example.</summary>
    public static bool HasCode(string category) => category == LessonCourse.CategoryProgramming;

    /// <summary>The kind of task the neural network writes: outside programming the one asked for, or a mix of all.</summary>
    public static string TaskKind(string category, string? asked)
    {
        if (HasCode(category)) return asked is "sql" or "code" or "text" ? asked : "auto";
        return StudyRules.Kinds(category).Contains(asked) ? asked! : StudyRules.Mix;
    }

    /// <summary>Added to the order for practice tasks; empty for programming.</summary>
    public static string ForTasks(string category)
    {
        if (category == LessonCourse.CategoryLanguages)
            return "This is a course of a foreign language, so never write about programming. A \"text\" task is one of these: translate a word or a short " +
                   "phrase, put one missing word into a sentence (show the gap as ___), give the right form of the word in brackets, " +
                   "correct one mistake in a sentence. The words and rules are only those of the lesson. In a \"text\" and a \"choice\" task the instruction is in the language " +
                   "of the student, the examples are in the language that is taught, and solution lists every correct way to write the answer, " +
                   "also with and without a short form (I am, I'm).";
        return ClusterSubjects.TryGetValue(category, out var subjects)
            ? $"This course prepares school leavers for the entrance exam in the cluster of {subjects}, so never write about programming. " +
              "Everything is in the language of the student. Questions are like in such an exam: a problem to calculate, a term, a date, a name, a formula. " +
              "Every question has only one correct answer that is a number, a word or a short phrase; give the numbers and units needed and say in the prompt in which unit " +
              "to answer. Solve each task yourself step by step before you write its solution. When the student types the answer, " +
              "solution lists every way to write it (0,5 and 0.5; with and without the unit). The hint names the rule or formula to use."
            : string.Empty;
    }

    /// <summary>Added to the order for lessons; empty for programming.</summary>
    public static string ForLessons(string category)
    {
        if (category == LessonCourse.CategoryLanguages)
            return "This is a course of a foreign language, not of programming. " + LessonShape +
                   "The things to remember are useful words or phrases with their translation, and the examples are sentences with their translation.";
        return ClusterSubjects.TryGetValue(category, out var subjects)
            ? $"This course prepares school leavers for the entrance exam in the cluster of {subjects}, not for programming. " + LessonShape +
              "The things to remember are rules, formulas, terms or dates, and the example is an exam task."
            : string.Empty;
    }
}
