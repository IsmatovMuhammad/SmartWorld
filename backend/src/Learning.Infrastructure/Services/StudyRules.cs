using Learning.Domain.Entities;

namespace Learning.Infrastructure.Services;

/// <summary>
/// The practice outside programming: cards and sentences for languages, then tests and questions. Clusters have no cards:
/// their practice is like the exam.
/// </summary>
public static class StudyRules
{
    /// <summary>A set of all kinds; the server says which task is of which kind.</summary>
    public const string Mix = "study";

    private static readonly string[] LanguageKinds =
        [CourseLessonExercise.KindWord, CourseLessonExercise.KindSentence, CourseLessonExercise.KindChoice, CourseLessonExercise.KindText];

    private static readonly string[] ClusterKinds =
        [CourseLessonExercise.KindSentence, CourseLessonExercise.KindChoice, CourseLessonExercise.KindText];

    public static string[] Kinds(string category) => IsLanguage(category) ? LanguageKinds : ClusterKinds;

    private const double CardsPart = 0.4;
    private const double SentencesPart = 0.6;
    private const double TestPart = 0.8;

    public const string Card =
        "Kind \"word\": a word card. prompt is ONE useful word or short phrase of the lesson in the language that is taught, with nothing else " +
        "(no translation, no instruction). solution is its translation into the language of the student. hint is a short example sentence " +
        "with this word in the language that is taught. setup is empty. codeLanguage is the language of prompt.";

    private const string LanguageSentence =
        "Kind \"sentence\": the student builds a sentence from given words. prompt is only the sentence in the language of the student. " +
        "solution is its translation in the language that is taught, ";

    private const string SubjectSentence =
        "Kind \"sentence\": the student builds a rule or a definition from given words. prompt asks for it in one short question. solution is the answer, ";

    private const string SentenceShape =
        "3-9 words separated by spaces (also in Chinese); when the same words have another right order, write it on the next line. " +
        "setup has 1-3 extra words that do not fit the sentence, one per line. hint is a short tip about the rule in the language of the student. " +
        "codeLanguage is the language of solution.";

    public static string Sentence(string category) => (IsLanguage(category) ? LanguageSentence : SubjectSentence) + SentenceShape;

    /// <summary>In a language course the student first learns the cards and then uses them; a cluster starts with the test.</summary>
    public static string KindOf(string category, int position, int total) => ((double)(position - 1) / total) switch
    {
        < CardsPart when IsLanguage(category) => CourseLessonExercise.KindWord,
        < SentencesPart when IsLanguage(category) => CourseLessonExercise.KindSentence,
        < TestPart => CourseLessonExercise.KindChoice,
        _ => CourseLessonExercise.KindText
    };

    /// <summary>Only words of a language are learned with cards and read aloud.</summary>
    public static bool IsLanguage(string category) => category == LessonCourse.CategoryLanguages;
}
