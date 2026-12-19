using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class CourseLevelConfiguration : IEntityTypeConfiguration<CourseLevel>
{
    public void Configure(EntityTypeBuilder<CourseLevel> builder)
    {
        builder.ToTable("course_levels");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Title).HasMaxLength(150);

        // Levels belong to their course and are removed with it.
        builder.HasOne(x => x.Course)
            .WithMany(c => c.Levels)
            .HasForeignKey(x => x.CourseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.CourseId, x.OrderIndex });
    }
}
