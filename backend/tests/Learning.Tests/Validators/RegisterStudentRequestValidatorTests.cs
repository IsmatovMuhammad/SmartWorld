using Learning.Application.DTOs.Auth;
using Learning.Application.Validators.Auth;

namespace Learning.Tests.Validators;

public class RegisterStudentRequestValidatorTests
{
    private readonly RegisterStudentRequestValidator _validator = new();

    /// <summary>A correct request; each test spoils only one field.</summary>
    private static RegisterStudentRequest ValidRequest() => new()
    {
        FirstName = "Ali",
        LastName = "Valiev",
        Email = "ali@example.com",
        Password = "Test1234"
    };

    [Fact]
    public void ValidRequest_Passes()
    {
        var result = _validator.Validate(ValidRequest());

        Assert.True(result.IsValid);
    }

    [Theory]
    [InlineData("Test123")]
    [InlineData("test1234")]
    [InlineData("TEST1234")]
    [InlineData("TestTest")]
    public void WeakPassword_Fails(string password)
    {
        var request = ValidRequest();
        request.Password = password;

        var result = _validator.Validate(request);

        var error = Assert.Single(result.Errors);
        Assert.Equal("Password", error.PropertyName);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-an-email")]
    public void WrongEmail_Fails(string email)
    {
        var request = ValidRequest();
        request.Email = email;

        var result = _validator.Validate(request);

        Assert.False(result.IsValid);
        Assert.All(result.Errors, e => Assert.Equal("Email", e.PropertyName));
    }

    [Fact]
    public void EmptyFirstName_Fails()
    {
        var request = ValidRequest();
        request.FirstName = "";

        var result = _validator.Validate(request);

        var error = Assert.Single(result.Errors);
        Assert.Equal("FirstName", error.PropertyName);
    }
}
