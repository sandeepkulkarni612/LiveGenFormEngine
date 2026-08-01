namespace LiveGenFormEngineServer.Models
{
    public class UserRegistration
    {
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? Email { get; set; }
        public string? MobileNumber { get; set; }
        public string? PhoneNumber { get; set; }
        public string? DateOfBirth { get; set; }
        public string? Gender { get; set; }
        public string? PermanentAddress { get; set; }
        public string? CurrentAddress { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string? Country { get; set; }
        public string? ZipCode { get; set; }
        public string? ProfilePicture { get; set; }
        public bool? WebLogin { get; set; }
        public bool? AppLogin { get; set; }
        public string? Password { get; set; }
        public string? ConformPassword { get; set; }
        // Hashed password (never store plain text)
        public string? PasswordHash { get; set; }

        // Optional: Salt for password hashing
        public string? PasswordSalt { get; set; }
        public string? QrSecrateKey { get; set; }
        public string? RecordId { get; set; }
        public string? Mode { get; set; }

    }
}
