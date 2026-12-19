namespace SmartWorld.Domain.Enums;

/// <summary>Where the money of a payment transaction came from.</summary>
public enum PaymentSource
{
    /// <summary>Real money received by an admin (cash, card, transfer). Counts as revenue.</summary>
    Admin = 1,
    /// <summary>Student converted coins to somoni. Not revenue (a reward/discount).</summary>
    Coins = 2,
    /// <summary>Applied from the student's prepaid somoni balance (already counted when received).</summary>
    Balance = 3
}
