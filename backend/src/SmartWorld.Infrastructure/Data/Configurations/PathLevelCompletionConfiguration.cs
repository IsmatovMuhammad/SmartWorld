using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartWorld.Domain.Entities;

namespace SmartWorld.Infrastructure.Data.Configurations;

public class PathLevelCompletionConfiguration : IEntityTypeConfiguration<PathLevelCompletion>
{
    public void Configure(EntityTypeBuilder<PathLevelCompletion> builder)
    {
        builder.ToTable("path_level_completions");
        builder.HasKey(x => x.Id);

        builder.HasOne(x => x.Student)
            .WithMany(s => s.PathLevelCompletions)
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.StudentId, x.LevelId });
    }
}
