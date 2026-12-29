using Financeisimportant_backend.Models;
using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using System.Data;
using Microsoft.AspNetCore.Authorization;
using System.Text.Json;

namespace Financeisimportant_backend.Controllers
{
    [ApiController]
    [Authorize]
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

        private static Client ReadClient(MySqlDataReader reader)
        {
            return new Client
            {
                Id = reader.GetInt32("id"),
                Name = reader.GetString("name"),

                TaxNumber = reader.IsDBNull("tax_number")
                    ? null : reader.GetString("tax_number"),

                Email = reader.IsDBNull("email")
                    ? null : reader.GetString("email"),

                Phone = reader.IsDBNull("phone")
                    ? null : reader.GetString("phone"),

                Address = reader.IsDBNull("address")
                    ? null : reader.GetString("address"),

                BusinessType = reader.GetString("business_type"),
                TaxType = reader.GetString("tax_type"),

                MonthlyFee = reader.IsDBNull("monthly_fee")
                    ? null : reader.GetDecimal("monthly_fee"),

                IsActive = reader.GetBoolean("is_active"),

                CreatedAt = reader.IsDBNull("created_at")
                    ? null : reader.GetDateTime("created_at")
            };
        }

        [HttpGet]
        public async Task<IActionResult> GetClients()
        {
            var clients = new List<Client>();

            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query =
                "SELECT * FROM clients ORDER BY id";

            await using var command =
                new MySqlCommand(query, connection);

            await using var reader =
                await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                clients.Add(ReadClient(reader));
            }

            return Ok(clients);
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetClient(int id)
        {
            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query =
                "SELECT * FROM clients WHERE id = @id";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue("@id", id);

            await using var reader =
                await command.ExecuteReaderAsync();

            if (await reader.ReadAsync())
            {
                return Ok(ReadClient(reader));
            }

            return NotFound(new
            {
                message = "Az ügyfél nem található."
            });
        }
        [HttpPost]
        public async Task<IActionResult> CreateClient(Client client)
        {
            if (string.IsNullOrWhiteSpace(client.Name) ||
                string.IsNullOrWhiteSpace(client.BusinessType) ||
                string.IsNullOrWhiteSpace(client.TaxType))
            {
                return BadRequest(new
                {
                    message = "A kötelező mezők kitöltése szükséges."
                });
            }

            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
                INSERT INTO clients
                (name, tax_number, email, phone, address,
                 business_type, tax_type, monthly_fee, is_active)
                VALUES
                (@name, @taxNumber, @email, @phone, @address,
                 @businessType, @taxType, @monthlyFee, @isActive)";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue("@name", client.Name);
            command.Parameters.AddWithValue("@taxNumber", client.TaxNumber);
            command.Parameters.AddWithValue("@email", client.Email);
            command.Parameters.AddWithValue("@phone", client.Phone);
            command.Parameters.AddWithValue("@address", client.Address);
            command.Parameters.AddWithValue("@businessType", client.BusinessType);
            command.Parameters.AddWithValue("@taxType", client.TaxType);
            command.Parameters.AddWithValue("@monthlyFee", client.MonthlyFee);
            command.Parameters.AddWithValue("@isActive", client.IsActive);

            try
            {
                await command.ExecuteNonQueryAsync();
            }
            catch (MySqlException ex) when (ex.Number == 1062)
            {
                return Conflict(new
                {
                    message = "Ezzel az adószámmal már létezik ügyfél."
                });
            }

            client.Id = (int)command.LastInsertedId;

            return CreatedAtAction(
                nameof(GetClient),
                new { id = client.Id },
                client);
        }
        [HttpPut("{id:int}")]
        public async Task<IActionResult> UpdateClient(
    int id, JsonElement client)
        {
            if (client.ValueKind != JsonValueKind.Object)
            {
                return BadRequest(new
                {
                    message = "Érvénytelen kérés."
                });
            }

            var fields = new Dictionary<string, string>(
                StringComparer.OrdinalIgnoreCase)
    {
        { "name", "name" },
        { "taxNumber", "tax_number" },
        { "email", "email" },
        { "phone", "phone" },
        { "address", "address" },
        { "businessType", "business_type" },
        { "taxType", "tax_type" },
        { "monthlyFee", "monthly_fee" },
        { "isActive", "is_active" }
    };

            var updates = new List<string>();

            await using var connection =
                new MySqlConnection(_connectionString);

            await using var command = connection.CreateCommand();

            command.Parameters.AddWithValue("@id", id);

            foreach (var property in client.EnumerateObject())
            {
                if (!fields.TryGetValue(property.Name, out var column))
                    continue;

                object value;

                if (column == "monthly_fee")
                {
                    if (property.Value.ValueKind != JsonValueKind.Number ||
                        !property.Value.TryGetDecimal(out decimal fee) ||
                        fee < 0 || fee > 9999999999.99m)
                    {
                        return BadRequest(new
                        {
                            message = "Érvénytelen havi könyvelési díj."
                        });
                    }

                    value = fee;
                }
                else if (column == "is_active")
                {
                    if (property.Value.ValueKind != JsonValueKind.True &&
                        property.Value.ValueKind != JsonValueKind.False)
                    {
                        return BadRequest(new
                        {
                            message = "Érvénytelen ügyfélállapot."
                        });
                    }

                    value = property.Value.GetBoolean();
                }
                else
                {
                    bool required = column == "name" ||
                                    column == "business_type" ||
                                    column == "tax_type";

                    if (property.Value.ValueKind == JsonValueKind.Null &&
                        !required)
                    {
                        value = DBNull.Value;
                    }
                    else if (property.Value.ValueKind ==
                             JsonValueKind.String)
                    {
                        string text = property.Value.GetString()!;

                        if (required && string.IsNullOrWhiteSpace(text))
                        {
                            return BadRequest(new
                            {
                                message = "A kötelező mezők nem lehetnek üresek."
                            });
                        }

                        int maxLength = column switch
                        {
                            "tax_number" => 20,
                            "phone" => 30,
                            "address" => 255,
                            "business_type" => 100,
                            "tax_type" => 100,
                            _ => 150
                        };

                        if (text.Length > maxLength)
                        {
                            return BadRequest(new
                            {
                                message = "Az egyik mező értéke túl hosszú."
                            });
                        }

                        value = text;
                    }
                    else
                    {
                        return BadRequest(new
                        {
                            message = "Érvénytelen mezőérték."
                        });
                    }
                }

                string parameter = $"@p{updates.Count}";

                updates.Add($"{column} = {parameter}");
                command.Parameters.AddWithValue(parameter, value);
            }

            if (updates.Count == 0)
            {
                return BadRequest(new
                {
                    message = "Nincs módosítandó mező."
                });
            }

            command.CommandText =
                $"UPDATE clients SET {string.Join(", ", updates)} WHERE id = @id";

            await connection.OpenAsync();

            try
            {
                int affectedRows = await command.ExecuteNonQueryAsync();

                if (affectedRows == 0)
                {
                    return NotFound(new
                    {
                        message = "Az ügyfél nem található."
                    });
                }
            }
            catch (MySqlException ex) when (ex.Number == 1062)
            {
                return Conflict(new
                {
                    message = "Ezzel az adószámmal már létezik ügyfél."
                });
            }

            return NoContent();
        }
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> DeleteClient(int id)
        {
            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query =
                "DELETE FROM clients WHERE id = @id";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue("@id", id);

            try
            {
                int affectedRows = await command.ExecuteNonQueryAsync();

                if (affectedRows == 0)
                {
                    return NotFound(new
                    {
                        message = "Az ügyfél nem található."
                    });
                }
            }
            catch (MySqlException ex) when (ex.Number == 1451)
            {
                return Conflict(new
                {
                    message = "Az ügyfél nem törölhető, mert feladatok tartoznak hozzá."
                });
            }

            return NoContent();
        }
    }
}