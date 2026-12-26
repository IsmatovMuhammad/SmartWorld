using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Learning.Domain.Entities;

namespace Learning.Infrastructure.Data.Configurations;

public class CourseIncludeConfiguration : IEntityTypeConfiguration<CourseInclude>
{
    public void Configure(EntityTypeBuilder<CourseInclude> builder)
    {
        builder.ToTable("course_includes");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Title).HasMaxLength(120);

        builder.HasOne(x => x.ParentCourse)
            .WithMany(c => c.Includes)
            .HasForeignKey(x => x.ParentCourseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.ChildCourse)
            .WithMany()
            .HasForeignKey(x => x.ChildCourseId)
            .OnDelete(DeleteBehavior.Cascade);

        // The same course can be inside another one only once. Removed rows stay in the table (soft delete), so they do not count.
        builder.HasIndex(x => new { x.ParentCourseId, x.ChildCourseId }).IsUnique().HasFilter("\"IsDeleted\" = false");
    }
}
