using SmartWorld.Domain.Common;

namespace SmartWorld.Domain.Entities;

public class Message : BaseEntity
{
    public Guid SenderUserId { get; set; }
    public Guid ReceiverUserId { get; set; }
    public Guid? GroupId { get; set; }
    public string Content { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime? ReadAt { get; set; }
    public bool IsParentCommunication { get; set; }

    public Group? Group { get; set; }
}
