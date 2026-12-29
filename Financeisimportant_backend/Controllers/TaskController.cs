using Microsoft.AspNetCore.Mvc;
using MySqlConnector;
using Financeisimportant_backend.Models;
using Microsoft.AspNetCore.Authorization;

namespace Financeisimportant_backend.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/[controller]")]
    public class TasksController : ControllerBase
    {
        private readonly string _connectionString;

        public TasksController(IConfiguration configuration)
        {
            _connectionString = configuration
                .GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException(
                    "Hiányzó adatbázis-kapcsolat.");
        }

        [HttpGet]
        public async Task<IActionResult> GetTasks()
        {
            var tasks = new List<ClientTask>();

            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
                SELECT id, client_id, title, description,
                       due_date, status, priority,
                       created_at, completed_at
                FROM tasks
                ORDER BY due_date, id";

            await using var command =
                new MySqlCommand(query, connection);

            await using var reader =
                await command.ExecuteReaderAsync();

            while (await reader.ReadAsync())
            {
                tasks.Add(new ClientTask
                {
                    Id = reader.GetInt32("id"),
                    ClientId = reader.GetInt32("client_id"),
                    Title = reader.GetString("title"),

                    Description = reader.IsDBNull(
                        reader.GetOrdinal("description"))
                        ? null : reader.GetString("description"),

                    DueDate = reader.GetDateTime("due_date"),
                    Status = reader.GetString("status"),
                    Priority = reader.GetString("priority"),

                    CreatedAt = reader.IsDBNull(
                        reader.GetOrdinal("created_at"))
                        ? null : reader.GetDateTime("created_at"),

                    CompletedAt = reader.IsDBNull(
                        reader.GetOrdinal("completed_at"))
                        ? null : reader.GetDateTime("completed_at")
                });
            }

            return Ok(tasks);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetTask(int id)
        {
            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
                SELECT id, client_id, title, description,
                       due_date, status, priority,
                       created_at, completed_at
                FROM tasks
                WHERE id = @id";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue("@id", id);

            await using var reader =
                await command.ExecuteReaderAsync();

            if (!await reader.ReadAsync())
            {
                return NotFound(new
                {
                    message = "A feladat nem található."
                });
            }

            var task = new ClientTask
            {
                Id = reader.GetInt32("id"),
                ClientId = reader.GetInt32("client_id"),
                Title = reader.GetString("title"),

                Description = reader.IsDBNull(
                    reader.GetOrdinal("description"))
                    ? null : reader.GetString("description"),

                DueDate = reader.GetDateTime("due_date"),
                Status = reader.GetString("status"),
                Priority = reader.GetString("priority"),

                CreatedAt = reader.IsDBNull(
                    reader.GetOrdinal("created_at"))
                    ? null : reader.GetDateTime("created_at"),

                CompletedAt = reader.IsDBNull(
                    reader.GetOrdinal("completed_at"))
                    ? null : reader.GetDateTime("completed_at")
            };

            return Ok(task);
        }

        [HttpPost]
        public async Task<IActionResult> CreateTask(ClientTask task)
        {
            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
                INSERT INTO tasks
                (client_id, title, description, due_date,
                 status, priority, completed_at)
                VALUES
                (@clientId, @title, @description, @dueDate,
                 @status, @priority,
                 CASE WHEN @status = 'Completed'
                      THEN CURRENT_TIMESTAMP ELSE NULL END)";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue(
                "@clientId", task.ClientId);

            command.Parameters.AddWithValue(
                "@title", task.Title);

            command.Parameters.AddWithValue(
                "@description", task.Description);

            command.Parameters.AddWithValue(
                "@dueDate", task.DueDate!.Value.Date);

            command.Parameters.AddWithValue(
                "@status", task.Status);

            command.Parameters.AddWithValue(
                "@priority", task.Priority);

            try
            {
                await command.ExecuteNonQueryAsync();
            }
            catch (MySqlException ex) when (ex.Number == 1452)
            {
                return BadRequest(new
                {
                    message = "A megadott ügyfél nem létezik."
                });
            }

            task.Id = (int)command.LastInsertedId;

            return CreatedAtAction(
                nameof(GetTask),
                new { id = task.Id },
                task);
        }
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateTask(int id, ClientTask task)
        {
            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
        UPDATE tasks
        SET client_id = @clientId,
            title = @title,
            description = @description,
            due_date = @dueDate,
            priority = @priority,
            completed_at = CASE
                WHEN @status = 'Completed'
                THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
                ELSE NULL
            END,
            status = @status
        WHERE id = @id";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue("@id", id);
            command.Parameters.AddWithValue("@clientId", task.ClientId);
            command.Parameters.AddWithValue("@title", task.Title);
            command.Parameters.AddWithValue("@description",
                (object?)task.Description ?? DBNull.Value);
            command.Parameters.AddWithValue("@dueDate", task.DueDate);
            command.Parameters.AddWithValue("@status", task.Status);
            command.Parameters.AddWithValue("@priority", task.Priority);

            try
            {
                int affectedRows = await command.ExecuteNonQueryAsync();

                if (affectedRows == 0)
                {
                    return NotFound(new
                    {
                        message = "A feladat nem található."
                    });
                }
            }
            catch (MySqlException ex) when (ex.Number == 1452)
            {
                return BadRequest(new
                {
                    message = "A megadott ügyfél nem létezik."
                });
            }

            return NoContent();
        }
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteTask(int id)
        {
            await using var connection =
                new MySqlConnection(_connectionString);

            await connection.OpenAsync();

            const string query = @"
        DELETE FROM tasks
        WHERE id = @id";

            await using var command =
                new MySqlCommand(query, connection);

            command.Parameters.AddWithValue("@id", id);

            int affectedRows = await command.ExecuteNonQueryAsync();

            if (affectedRows == 0)
            {
                return NotFound(new
                {
                    message = "A feladat nem található."
                });
            }

            return NoContent();
        }
    }
}