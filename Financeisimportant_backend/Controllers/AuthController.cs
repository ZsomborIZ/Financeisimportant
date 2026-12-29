using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using MySqlConnector;
using Financeisimportant_backend.Models;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.RateLimiting;

namespace Financeisimportant_backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        private readonly string _connectionString;
        private readonly PasswordHasher<User> _passwordHasher = new();

        public AuthController(IConfiguration configuration)
        {
            _configuration = configuration;

            _connectionString =
                configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "Hiányzó adatbázis-kapcsolat.");
        }

        [AllowAnonymous]
        [EnableRateLimiting("LoginPolicy")]
        [HttpPost("login")]
        public async Task<IActionResult> Login(LoginRequest request)
        {

            if (string.IsNullOrWhiteSpace(request.Username) ||
    string.IsNullOrWhiteSpace(request.Password))
            {
                return BadRequest(new
                {
                    message = "A felhasználónév és a jelszó megadása kötelező."
                });
            }

            if (request.Username.Length > 100 ||
                request.Password.Length > 128)
            {
                return BadRequest(new
                {
                    message = "Érvénytelen bejelentkezési adatok."
                });
            }
            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
                SELECT id, username, password_hash,
                       full_name, is_active
                FROM users
                WHERE username = @username
                LIMIT 1";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue(
                "@username", request.Username.Trim());

            await using var reader =
                await command.ExecuteReaderAsync();

            if (!await reader.ReadAsync())
            {
                return Unauthorized(new
                {
                    message = "Hibás felhasználónév vagy jelszó."
                });
            }

            var user = new User
            {
                Id = reader.GetInt32("id"),
                Username = reader.GetString("username"),
                PasswordHash = reader.GetString("password_hash"),
                FullName = reader.GetString("full_name"),
                IsActive = reader.GetBoolean("is_active")
            };

            var result = _passwordHasher.VerifyHashedPassword(
                user,
                user.PasswordHash,
                request.Password);

            if (!user.IsActive ||
                result == PasswordVerificationResult.Failed)
            {
                return Unauthorized(new
                {
                    message = "Hibás felhasználónév vagy jelszó."
                });
            }

            var key = new SymmetricSecurityKey(
                Convert.FromBase64String(
                    _configuration["Jwt:Key"]!));

            var credentials = new SigningCredentials(
                key,
                SecurityAlgorithms.HmacSha256);

            var claims = new[]
            {
                new Claim(
                    ClaimTypes.NameIdentifier,
                    user.Id.ToString()),

                new Claim(
                    ClaimTypes.Name,
                    user.Username),

                new Claim(
                    JwtRegisteredClaimNames.Jti,
                    Guid.NewGuid().ToString())
            };

            var expirationMinutes =
                _configuration.GetValue<int>(
                    "Jwt:ExpirationMinutes", 60);

            var expiration =
                DateTime.UtcNow.AddMinutes(expirationMinutes);

            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: expiration,
                signingCredentials: credentials);

            return Ok(new
            {
                token = new JwtSecurityTokenHandler()
                    .WriteToken(token),

                username = user.Username,
                fullName = user.FullName,
                expiresAt = expiration
            });
        }
    }
}