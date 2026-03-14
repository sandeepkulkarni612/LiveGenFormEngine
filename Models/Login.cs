using LiveGenFormEngineServer.Models;
using System.Data;

namespace LiveGenFormEngineServer.Models
{
    public class Login
    {
        public int Id { get; set; }

        public string? LoginType { get; set; }

        // Username or email used for login
        public string? UserEmail { get; set; }

        public string? Password { get; set; }

        // Hashed password (never store plain text)
        public string? PasswordHash { get; set; }

        // Optional: Salt for password hashing
        public string? PasswordSalt { get; set; }

        // To track user roles (admin/user/etc.)
        public string? Role { get; set; }

        // To track account status (active/inactive/etc.)
        public bool?  IsActive { get; set; } = true;

        // Optional: Last login timestamp
        public DateTime? LastLogin { get; set; }

        // Optional: Created/updated timestamps
        public DateTime? CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? UpdatedAt { get; set; }

        public string? OTP { get; set; }

        public bool? RememberMe { get; set; }
    }

}
