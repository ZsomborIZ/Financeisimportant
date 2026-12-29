using Microsoft.AspNetCore.Identity;
using MySqlConnector;
using Financeisimportant_backend.Models;

namespace Financeisimportant_backend.Services
{
    public static class UserSeeder
    {
        public static async Task SeedAsync(
            IConfiguration configuration)
        {
            var connectionString =
                configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "Hiányzó adatbázis-kapcsolat.");

            await using var connection =
                new MySqlConnection(connectionString);

            await connection.OpenAsync();

            await using var checkCommand = new MySqlCommand(
                "SELECT COUNT(*) FROM users", connection);

            var count = Convert.ToInt32(
                await checkCommand.ExecuteScalarAsync());

            if (count > 0)
                return;

            var password = configuration["Admin:Password"];

            if (string.IsNullOrWhiteSpace(password) ||
                password.Length < 12 ||
                password.Length > 128)
            {
                throw new InvalidOperationException(
                    "Az admin jelszónak 12-128 karakteresnek kell lennie.");
            }

            var user = new User
            {
                Username = "admin",
                FullName = "Adminisztrátor",
                IsActive = true
            };

            var passwordHasher = new PasswordHasher<User>();

            user.PasswordHash =
                passwordHasher.HashPassword(user, password);

            const string query = @"
                INSERT INTO users
                    (username, password_hash, full_name, is_active)
                VALUES
                    (@username, @passwordHash, @fullName, @isActive)";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue(
                "@username", user.Username);

            command.Parameters.AddWithValue(
                "@passwordHash", user.PasswordHash);

            command.Parameters.AddWithValue(
                "@fullName", user.FullName);

            command.Parameters.AddWithValue(
                "@isActive", user.IsActive);

            await command.ExecuteNonQueryAsync();
        }
    }
}