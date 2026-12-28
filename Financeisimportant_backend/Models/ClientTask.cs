using System.ComponentModel.DataAnnotations;

namespace Financeisimportant_backend.Models
{
    public class ClientTask
    {
        public int Id { get; set; }

        [Range(1, int.MaxValue,
            ErrorMessage = "Érvénytelen ügyfélazonosító.")]
        public int ClientId { get; set; }

        [Required(ErrorMessage = "A feladat neve kötelező.")]
        [StringLength(150)]
        public string Title { get; set; } = string.Empty;

        public string? Description { get; set; }

        [Required(ErrorMessage = "A határidő kötelező.")]
        public DateTime? DueDate { get; set; }

        [RegularExpression("^(Pending|InProgress|Completed)$",
            ErrorMessage = "Érvénytelen állapot.")]
        public string Status { get; set; } = "Pending";

        [RegularExpression("^(Low|Normal|High)$",
            ErrorMessage = "Érvénytelen prioritás.")]
        public string Priority { get; set; } = "Normal";

        public DateTime? CreatedAt { get; set; }

        public DateTime? CompletedAt { get; set; }
    }
}