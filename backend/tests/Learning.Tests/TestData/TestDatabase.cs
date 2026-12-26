using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Learning.Domain.Entities;
using Learning.Infrastructure.Data;
using Learning.Infrastructure.Identity;

namespace Learning.Tests.TestData;

/// <summary>An empty database in memory. It disappears when the connection is closed, so every test starts clean.</summary>
public sealed class TestDatabase : IDisposable
{
    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    public AppDbContext Db { get; }

    public TestDatabase()
    {
        _connection.Open();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlite(_connection)
            .AddInterceptors(new RemoveForUpdateInterceptor())
            .Options;
        Db = new AppDbContext(options);
        Db.Database.EnsureCreated();
    }

    public async Task<Student> AddStudentAsync(string phoneNumber)
    {
        var user = new ApplicationUser { Id = Guid.NewGuid(), UserName = phoneNumber };
        var student = new Student { UserId = user.Id, FirstName = "Ali", LastName = "Valiev", PhoneNumber = phoneNumber };
        Db.Users.Add(user);
        Db.Students.Add(student);
        await Db.SaveChangesAsync();
        return student;
    }

    public void Dispose()
    {
        Db.Dispose();
        _connection.Dispose();
    }
}
