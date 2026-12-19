using Microsoft.EntityFrameworkCore;
using SmartWorld.Application.DTOs.Management;
using SmartWorld.Application.Interfaces;
using SmartWorld.Domain.Common;
using SmartWorld.Domain.Entities;
using SmartWorld.Domain.Exceptions;
using SmartWorld.Infrastructure.Data;
using static SmartWorld.Infrastructure.Services.ServiceHelpers;

namespace SmartWorld.Infrastructure.Services;

public class BranchService : IBranchService
{
    private readonly AppDbContext _db;

    public BranchService(AppDbContext db) => _db = db;

    public async Task<List<BranchDto>> GetAllAsync(CancellationToken ct = default) =>
        await _db.Branches.AsNoTracking()
            .OrderBy(b => b.Name)
            .Select(b => new BranchDto
            {
                Id = b.Id,
                Name = b.Name,
                Code = b.Code,
                Address = b.Address,
                Phone = b.Phone,
                Email = b.Email,
                IsActive = b.IsActive,
                StudentsCount = b.Students.Count(),
                TeachersCount = b.Teachers.Count()
            })
            .ToListAsync(ct);

    public async Task<BranchDto> CreateAsync(BranchRequest request, Actor actor, CancellationToken ct = default)
    {
        var branch = new Branch();
        await ApplyAsync(branch, request, ct);
        _db.Branches.Add(branch);
        Audit(_db, actor, "Create", "Branch", branch.Id, new { branch.Name, branch.Code });
        await _db.SaveChangesAsync(ct);
        return (await GetAllAsync(ct)).First(b => b.Id == branch.Id);
    }

    public async Task<BranchDto> UpdateAsync(Guid id, BranchRequest request, Actor actor, CancellationToken ct = default)
    {
        var branch = await _db.Branches.FirstOrDefaultAsync(b => b.Id == id, ct) ?? throw new NotFoundException("Branch", id);
        await ApplyAsync(branch, request, ct);
        Audit(_db, actor, "Update", "Branch", branch.Id, new { branch.Name, branch.Code });
        await _db.SaveChangesAsync(ct);
        return (await GetAllAsync(ct)).First(b => b.Id == branch.Id);
    }

    public async Task DeleteAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Branches.AnyAsync(b => b.Id == id, ct)) throw new NotFoundException("Branch", id);

        var inUse = await _db.Users.AnyAsync(u => u.BranchId == id, ct)
            || await _db.Students.AnyAsync(s => s.BranchId == id, ct)
            || await _db.Teachers.AnyAsync(t => t.BranchId == id, ct)
            || await _db.AdminProfiles.AnyAsync(a => a.BranchId == id, ct)
            || await _db.Groups.AnyAsync(g => g.BranchId == id, ct)
            || await _db.Courses.AnyAsync(c => c.BranchId == id, ct)
            || await _db.Payments.AnyAsync(p => p.BranchId == id, ct)
            || await _db.Expenses.AnyAsync(e => e.BranchId == id, ct);
        if (inUse) throw new ConflictException("This branch is still referenced by users, groups, courses or finance records.");

        await _db.Branches.IgnoreQueryFilters().Where(b => b.Id == id).ExecuteDeleteAsync(ct);
        Audit(_db, actor, "Delete", "Branch", id);
        await _db.SaveChangesAsync(ct);
    }

    private async Task ApplyAsync(Branch branch, BranchRequest request, CancellationToken ct)
    {
        branch.Name = Required(request.Name, "Name", 150);
        branch.Code = Required(request.Code, "Code", 30).ToUpperInvariant();
        branch.Address = Optional(request.Address, 300);
        branch.Phone = Optional(request.Phone, 30);
        branch.Email = Optional(request.Email, 256);
        branch.IsActive = request.IsActive;

        if (await _db.Branches.IgnoreQueryFilters().AnyAsync(b => b.Code == branch.Code && b.Id != branch.Id, ct))
        {
            throw new ConflictException($"A branch with code '{branch.Code}' already exists.");
        }
    }
}

public class AcademicService : IAcademicService
{
    private readonly AppDbContext _db;

    public AcademicService(AppDbContext db) => _db = db;

    // ---------------- Courses ----------------

    public async Task<List<CourseDto>> GetCoursesAsync(CancellationToken ct = default) =>
        await _db.Courses.AsNoTracking()
            .OrderBy(c => c.LevelTag).ThenBy(c => c.Title)
            .Select(c => new CourseDto
            {
                Id = c.Id,
                Title = c.Title,
                Code = c.Code,
                Description = c.Description,
                LevelTag = c.LevelTag,
                Price = c.Price,
                DurationMonths = c.DurationMonths,
                IsPublished = c.IsPublished,
                LessonsCount = c.Lessons.Count(),
                GroupsCount = c.Groups.Count()
            })
            .ToListAsync(ct);

    public async Task<CourseDto> CreateCourseAsync(CourseRequest request, Actor actor, CancellationToken ct = default)
    {
        var course = new Course();
        await ApplyCourseAsync(course, request, ct);
        _db.Courses.Add(course);
        Audit(_db, actor, "Create", "Course", course.Id, new { course.Title, course.Code });
        await _db.SaveChangesAsync(ct);
        return (await GetCoursesAsync(ct)).First(c => c.Id == course.Id);
    }

    public async Task<CourseDto> UpdateCourseAsync(Guid id, CourseRequest request, Actor actor, CancellationToken ct = default)
    {
        var course = await _db.Courses.FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw new NotFoundException("Course", id);
        await ApplyCourseAsync(course, request, ct);
        Audit(_db, actor, "Update", "Course", course.Id, new { course.Title, course.Code });
        await _db.SaveChangesAsync(ct);
        return (await GetCoursesAsync(ct)).First(c => c.Id == course.Id);
    }

    public async Task DeleteCourseAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Courses.AnyAsync(c => c.Id == id, ct)) throw new NotFoundException("Course", id);

        if (await _db.Groups.IgnoreQueryFilters().AnyAsync(g => g.CourseId == id, ct))
            throw new ConflictException("This course is used by groups. Delete or move the groups first.");
        if (await _db.Exams.IgnoreQueryFilters().AnyAsync(e => e.CourseId == id, ct)
            || await _db.Payments.IgnoreQueryFilters().AnyAsync(p => p.CourseId == id, ct)
            || await _db.Certificates.IgnoreQueryFilters().AnyAsync(c => c.CourseId == id, ct))
            throw new ConflictException("This course has exams, payments or certificates and cannot be deleted.");

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.LessonCompletions.IgnoreQueryFilters().Where(c => c.Lesson.CourseId == id).ExecuteDeleteAsync(ct);
        await _db.Lessons.IgnoreQueryFilters().Where(l => l.CourseId == id).ExecuteDeleteAsync(ct);
        await _db.StudentCourseEnrollments.IgnoreQueryFilters().Where(e => e.CourseId == id).ExecuteDeleteAsync(ct);
        await _db.Courses.IgnoreQueryFilters().Where(c => c.Id == id).ExecuteDeleteAsync(ct);
        Audit(_db, actor, "Delete", "Course", id);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private async Task ApplyCourseAsync(Course course, CourseRequest request, CancellationToken ct)
    {
        course.Title = Required(request.Title, "Title", 200);
        course.Code = Required(request.Code, "Code", 50).ToUpperInvariant();
        course.Description = Optional(request.Description, 2000);
        course.LevelTag = CefrLevel(request.LevelTag, "LevelTag");
        if (request.Price < 0) throw new ValidationException(new Dictionary<string, string[]> { ["Price"] = ["Price cannot be negative."] });
        if (request.DurationMonths is < 1 or > 60) throw new ValidationException(new Dictionary<string, string[]> { ["DurationMonths"] = ["Duration must be between 1 and 60 months."] });
        course.Price = request.Price;
        course.DurationMonths = request.DurationMonths;
        course.IsPublished = request.IsPublished;

        if (await _db.Courses.IgnoreQueryFilters().AnyAsync(c => c.Code == course.Code && c.Id != course.Id, ct))
        {
            throw new ConflictException($"A course with code '{course.Code}' already exists.");
        }
    }

    // ---------------- Lessons ----------------

    public async Task<List<LessonDto>> GetLessonsAsync(Guid courseId, CancellationToken ct = default)
    {
        if (!await _db.Courses.AnyAsync(c => c.Id == courseId, ct)) throw new NotFoundException("Course", courseId);
        return await _db.Lessons.AsNoTracking()
            .Where(l => l.CourseId == courseId)
            .OrderBy(l => l.OrderIndex)
            .Select(l => new LessonDto
            {
                Id = l.Id,
                CourseId = l.CourseId,
                CourseTitle = l.Course.Title,
                OrderIndex = l.OrderIndex,
                Title = l.Title,
                Content = l.Content,
                VideoUrl = l.VideoUrl,
                EstimatedMinutes = l.EstimatedMinutes,
                IsPublished = l.IsPublished
            })
            .ToListAsync(ct);
    }

    public async Task<LessonDto> CreateLessonAsync(Guid courseId, LessonRequest request, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Courses.AnyAsync(c => c.Id == courseId, ct)) throw new NotFoundException("Course", courseId);
        var nextIndex = (await _db.Lessons.Where(l => l.CourseId == courseId).MaxAsync(l => (int?)l.OrderIndex, ct) ?? 0) + 1;

        var lesson = new Lesson { CourseId = courseId };
        ApplyLesson(lesson, request, nextIndex);
        _db.Lessons.Add(lesson);
        Audit(_db, actor, "Create", "Lesson", lesson.Id, new { lesson.Title });
        await _db.SaveChangesAsync(ct);
        return (await GetLessonsAsync(courseId, ct)).First(l => l.Id == lesson.Id);
    }

    public async Task<LessonDto> UpdateLessonAsync(Guid lessonId, LessonRequest request, Actor actor, CancellationToken ct = default)
    {
        var lesson = await _db.Lessons.FirstOrDefaultAsync(l => l.Id == lessonId, ct) ?? throw new NotFoundException("Lesson", lessonId);
        ApplyLesson(lesson, request, lesson.OrderIndex);
        Audit(_db, actor, "Update", "Lesson", lesson.Id, new { lesson.Title });
        await _db.SaveChangesAsync(ct);
        return (await GetLessonsAsync(lesson.CourseId, ct)).First(l => l.Id == lesson.Id);
    }

    public async Task DeleteLessonAsync(Guid lessonId, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Lessons.AnyAsync(l => l.Id == lessonId, ct)) throw new NotFoundException("Lesson", lessonId);
        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.LessonCompletions.IgnoreQueryFilters().Where(c => c.LessonId == lessonId).ExecuteDeleteAsync(ct);
        await _db.Lessons.IgnoreQueryFilters().Where(l => l.Id == lessonId).ExecuteDeleteAsync(ct);
        Audit(_db, actor, "Delete", "Lesson", lessonId);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private static void ApplyLesson(Lesson lesson, LessonRequest request, int defaultIndex)
    {
        lesson.Title = Required(request.Title, "Title", 200);
        lesson.Content = Required(request.Content, "Content", 20000);
        lesson.VideoUrl = Optional(request.VideoUrl, 500);
        if (request.EstimatedMinutes is < 1 or > 600)
            throw new ValidationException(new Dictionary<string, string[]> { ["EstimatedMinutes"] = ["Estimated minutes must be between 1 and 600."] });
        lesson.EstimatedMinutes = request.EstimatedMinutes;
        lesson.OrderIndex = request.OrderIndex is > 0 ? request.OrderIndex.Value : defaultIndex;
        lesson.IsPublished = request.IsPublished;
    }

    // ---------------- Groups ----------------

    private IQueryable<GroupDto> GroupQuery(IQueryable<Group> source) =>
        source.AsNoTracking()
            .OrderBy(g => g.Name)
            .Select(g => new GroupDto
            {
                Id = g.Id,
                Name = g.Name,
                CourseId = g.CourseId,
                CourseTitle = g.Course.Title,
                TeacherId = g.TeacherId,
                TeacherName = g.Teacher.FirstName + " " + g.Teacher.LastName,
                LevelName = g.LevelName ?? g.Course.LevelTag,
                MaxCapacity = g.MaxCapacity,
                StudentsCount = g.GroupStudents.Count(gs => gs.IsActive),
                StartDate = g.StartDate,
                IsActive = g.IsActive,
                Members = g.GroupStudents
                    .Where(gs => gs.IsActive)
                    .OrderBy(gs => gs.Student.FirstName)
                    .Select(gs => new GroupMemberDto
                    {
                        StudentId = gs.StudentId,
                        FullName = gs.Student.FirstName + " " + gs.Student.LastName,
                        Email = _db.Users.Where(u => u.Id == gs.Student.UserId).Select(u => u.Email).FirstOrDefault() ?? string.Empty,
                        JoinedAt = gs.JoinedAt
                    })
                    .ToList()
            });

    private async Task<GroupDto> GetGroupAsync(Guid id, CancellationToken ct) =>
        await GroupQuery(_db.Groups.Where(g => g.Id == id)).FirstOrDefaultAsync(ct)
        ?? throw new NotFoundException("Group", id);

    public Task<List<GroupDto>> GetGroupsAsync(CancellationToken ct = default) => GroupQuery(_db.Groups).ToListAsync(ct);

    public async Task<List<GroupDto>> GetTeacherGroupsAsync(Actor actor, CancellationToken ct = default)
    {
        var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
        return await GroupQuery(_db.Groups.Where(g => g.TeacherId == teacherId)).ToListAsync(ct);
    }

    public async Task<GroupDto> CreateGroupAsync(GroupRequest request, Actor actor, CancellationToken ct = default)
    {
        var group = new Group();
        await ApplyGroupAsync(group, request, ct);
        _db.Groups.Add(group);
        Audit(_db, actor, "Create", "Group", group.Id, new { group.Name });
        await _db.SaveChangesAsync(ct);
        return await GetGroupAsync(group.Id, ct);
    }

    public async Task<GroupDto> UpdateGroupAsync(Guid id, GroupRequest request, Actor actor, CancellationToken ct = default)
    {
        var group = await _db.Groups.FirstOrDefaultAsync(g => g.Id == id, ct) ?? throw new NotFoundException("Group", id);
        await ApplyGroupAsync(group, request, ct);
        var activeMembers = await _db.GroupStudents.CountAsync(gs => gs.GroupId == id && gs.IsActive, ct);
        if (group.MaxCapacity < activeMembers)
            throw new ValidationException(new Dictionary<string, string[]> { ["MaxCapacity"] = [$"The group already has {activeMembers} students."] });
        Audit(_db, actor, "Update", "Group", group.Id, new { group.Name });
        await _db.SaveChangesAsync(ct);
        return await GetGroupAsync(group.Id, ct);
    }

    public async Task DeleteGroupAsync(Guid id, Actor actor, CancellationToken ct = default)
    {
        if (!await _db.Groups.AnyAsync(g => g.Id == id, ct)) throw new NotFoundException("Group", id);

        if (await _db.Attendances.IgnoreQueryFilters().AnyAsync(a => a.GroupId == id, ct)
            || await _db.Homeworks.IgnoreQueryFilters().AnyAsync(h => h.GroupId == id, ct)
            || await _db.Exams.IgnoreQueryFilters().AnyAsync(e => e.GroupId == id, ct)
            || await _db.Payments.IgnoreQueryFilters().AnyAsync(p => p.GroupId == id, ct))
            throw new ConflictException("This group has attendance, homework, exams or payments and cannot be deleted. Deactivate it instead.");

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        await _db.Schedules.IgnoreQueryFilters().Where(s => s.GroupId == id).ExecuteDeleteAsync(ct);
        await _db.GroupStudents.IgnoreQueryFilters().Where(gs => gs.GroupId == id).ExecuteDeleteAsync(ct);
        await _db.Groups.IgnoreQueryFilters().Where(g => g.Id == id).ExecuteDeleteAsync(ct);
        Audit(_db, actor, "Delete", "Group", id);
        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    private async Task ApplyGroupAsync(Group group, GroupRequest request, CancellationToken ct)
    {
        group.Name = Required(request.Name, "Name", 150);

        var course = await _db.Courses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CourseId, ct)
            ?? throw new ValidationException(new Dictionary<string, string[]> { ["CourseId"] = ["Select an existing course."] });
        var teacherExists = await _db.Teachers.AnyAsync(t => t.Id == request.TeacherId, ct);
        if (!teacherExists)
            throw new ValidationException(new Dictionary<string, string[]> { ["TeacherId"] = ["Select an existing teacher."] });

        if (request.MaxCapacity is < 1 or > 200)
            throw new ValidationException(new Dictionary<string, string[]> { ["MaxCapacity"] = ["Capacity must be between 1 and 200."] });

        group.CourseId = course.Id;
        group.TeacherId = request.TeacherId;
        group.LevelName = string.IsNullOrWhiteSpace(request.LevelName) ? course.LevelTag : CefrLevel(request.LevelName, "LevelName");
        group.MaxCapacity = request.MaxCapacity;
        group.StartDate = request.StartDate ?? (group.StartDate == default ? Today : group.StartDate);
        group.IsActive = request.IsActive;
    }

    // ---------------- Membership ----------------

    private async Task<Group> GetGroupForMembershipAsync(Guid groupId, Actor actor, CancellationToken ct)
    {
        var group = await _db.Groups.AsNoTracking().FirstOrDefaultAsync(g => g.Id == groupId, ct)
            ?? throw new NotFoundException("Group", groupId);

        if (actor.Role == Roles.Teacher)
        {
            var teacherId = await GetTeacherIdAsync(_db, actor.UserId, ct);
            if (group.TeacherId != teacherId)
                throw new ForbiddenException("You can only manage students in your own groups.");
        }
        else if (actor.Role != Roles.Admin)
        {
            throw new ForbiddenException("You are not allowed to manage group members.");
        }

        return group;
    }

    public async Task<GroupDto> AddStudentToGroupAsync(Guid groupId, Guid studentId, Actor actor, CancellationToken ct = default)
    {
        var group = await GetGroupForMembershipAsync(groupId, actor, ct);

        var student = await _db.Students.AsNoTracking().FirstOrDefaultAsync(s => s.Id == studentId, ct)
            ?? throw new NotFoundException("Student", studentId);
        if (!student.IsActive) throw new ConflictException("This student account is deactivated.");

        if (await _db.GroupStudents.AnyAsync(gs => gs.GroupId == groupId && gs.StudentId == studentId, ct))
            throw new ConflictException("The student is already in this group.");

        var count = await _db.GroupStudents.CountAsync(gs => gs.GroupId == groupId && gs.IsActive, ct);
        if (count >= group.MaxCapacity) throw new ConflictException("The group is full.");

        _db.GroupStudents.Add(new GroupStudent { GroupId = groupId, StudentId = studentId, JoinedAt = DateTime.UtcNow, IsActive = true });
        Audit(_db, actor, "AddMember", "Group", groupId, new { studentId });
        await _db.SaveChangesAsync(ct);
        return await GetGroupAsync(groupId, ct);
    }

    public async Task<GroupDto> RemoveStudentFromGroupAsync(Guid groupId, Guid studentId, Actor actor, CancellationToken ct = default)
    {
        await GetGroupForMembershipAsync(groupId, actor, ct);

        var removed = await _db.GroupStudents.IgnoreQueryFilters()
            .Where(gs => gs.GroupId == groupId && gs.StudentId == studentId)
            .ExecuteDeleteAsync(ct);
        if (removed == 0) throw new NotFoundException("The student is not a member of this group.");

        Audit(_db, actor, "RemoveMember", "Group", groupId, new { studentId });
        await _db.SaveChangesAsync(ct);
        return await GetGroupAsync(groupId, ct);
    }

    public async Task<List<StudentLookupDto>> SearchStudentsAsync(string query, CancellationToken ct = default)
    {
        var q = query?.Trim().ToLower() ?? string.Empty;
        if (q.Length < 2) return [];

        return await (from s in _db.Students.AsNoTracking()
                      join u in _db.Users on s.UserId equals u.Id
                      where s.IsActive && u.IsActive &&
                            (s.FirstName.ToLower().Contains(q) || s.LastName.ToLower().Contains(q) || u.Email!.ToLower().Contains(q))
                      orderby s.FirstName
                      select new StudentLookupDto
                      {
                          Id = s.Id,
                          FullName = s.FirstName + " " + s.LastName,
                          Email = u.Email ?? string.Empty
                      })
            .Take(20)
            .ToListAsync(ct);
    }
}
