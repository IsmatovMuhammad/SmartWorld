namespace Learning.Domain.Enums;

public enum TopUpStatus
{
    /// <summary>The student says the money was sent; an admin has not looked yet.</summary>
    Pending = 1,
    /// <summary>The admin found the money in Alif: it is on the balance.</summary>
    Approved = 2,
    /// <summary>The admin did not find the money.</summary>
    Rejected = 3
}
