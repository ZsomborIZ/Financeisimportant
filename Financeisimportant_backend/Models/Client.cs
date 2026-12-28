using System.ComponentModel.DataAnnotations;

namespace Financeisimportant_backend.Models
{
    public class Client
    {
        public int Id { get; set; }

        [Required(ErrorMessage = "A név megadása kötelező.")]
        [StringLength(150)]
        public string Name { get; set; } = string.Empty;

        [StringLength(20)]
        public string? TaxNumber { get; set; }

        [EmailAddress(ErrorMessage = "Érvénytelen e-mail-cím.")]
        [StringLength(150)]
        public string? Email { get; set; }

        [StringLength(30)]
        public string? Phone { get; set; }

        [StringLength(255)]
        public string? Address { get; set; }

        [Required(ErrorMessage = "A vállalkozási forma kötelező.")]
        [StringLength(100)]
        public string BusinessType { get; set; } = string.Empty;

        [Required(ErrorMessage = "Az adózási forma kötelező.")]
        [StringLength(100)]
        public string TaxType { get; set; } = string.Empty;

        [Range(typeof(decimal), "0", "9999999999.99",
            ParseLimitsInInvariantCulture = true,
            ErrorMessage = "Érvénytelen könyvelési díj.")]
        public decimal? MonthlyFee { get; set; } = 0;

        public bool IsActive { get; set; } = true;

        public DateTime? CreatedAt { get; set; }
    }
}