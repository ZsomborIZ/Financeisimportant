
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;

namespace Financeisimportant_backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ClientsController : ControllerBase
    {
        private readonly string _connectionString;

        public ClientsController(IConfiguration configuration)
        {
            _connectionString = configuration
                .GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "Hiányzó adatbázis-kapcsolat.");
        }

        [HttpGet]
        public async Task<IActionResult> GetClients()
        {
            var clients = new List<object>();

            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
                SELECT id, name, email, business_type,
                       tax_type, monthly_fee, is_active
                FROM clients
                ORDER BY id";

            await using var command =
                new MySqlCommand(query, connection);

            await using var reader =
                await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                clients.Add(new
                {
                    Id = reader.GetInt32("id"),
                    Name = reader.GetString("name"),
                    Email = reader.IsDBNull(
                        reader.GetOrdinal("email"))
                        ? null : reader.GetString("email"),
                    BusinessType = reader.GetString("business_type"),
                    TaxType = reader.GetString("tax_type"),
                    MonthlyFee = reader.IsDBNull(
                        reader.GetOrdinal("monthly_fee"))
                        ? (decimal?)null : reader.GetDecimal("monthly_fee"),
                    IsActive = reader.GetBoolean("is_active")
                });
            }

            return Ok(clients);
        }
    }
}
