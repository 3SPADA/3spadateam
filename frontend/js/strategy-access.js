// Strategy Hub portal gate. The Worker is the authority for authentication and role permissions.
document.addEventListener("DOMContentLoaded", async () => {
  const gate = document.getElementById("strategy-access-gate");
  const page = document.getElementById("strategy-page");
  if (!gate || !page) return;

  const showGate = (heading, message, action = "") => {
    gate.innerHTML = '<div class="strategy-access-gate-card"><strong>' + heading + '</strong><p>' + message + '</p>' + action + '</div>';
    gate.hidden = false;
    page.hidden = true;
  };

  const token = localStorage.getItem("3spada_token");
  if (!token) {
    showGate("LOGIN DIBUTUHKAN", "Masuk ke akun 3SPADA untuk membuka Strategy Hub.", '<a class="strategy-primary" href="../login/">LOGIN 3SPADA</a>');
    return;
  }

  try {
    const response = await fetch(API_BASE + "/strategy/access", {
      method: "GET",
      headers: { Authorization: "Bearer " + token }
    });
    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
      localStorage.removeItem("3spada_token");
      showGate("SESI BERAKHIR", "Sesi login tidak valid atau sudah berakhir. Silakan login kembali.", '<a class="strategy-primary" href="../login/">LOGIN ULANG</a>');
      return;
    }
    if (response.status === 403) {
      showGate("AKSES DITOLAK", "Role akun ini tidak memiliki izin untuk membuka Strategy Hub.");
      return;
    }
    if (!response.ok || !data.capabilities?.enter_strategy_hub) {
      showGate("AKSES BELUM TERSEDIA", "Hak akses belum dapat diverifikasi. Coba muat ulang halaman.", '<button class="strategy-primary" type="button" onclick="window.location.reload()">COBA LAGI</button>');
      return;
    }

    document.querySelectorAll("[data-admin-only]").forEach((element) => {
      element.hidden = !data.capabilities.view_character_database;
    });
    gate.hidden = true;
    page.hidden = false;
    document.body.dataset.strategyRole = data.role;
  } catch (error) {
    showGate("KONEKSI BELUM TERSEDIA", "Tidak dapat memverifikasi akses ke server 3SPADA. Periksa koneksi lalu coba lagi.", '<button class="strategy-primary" type="button" onclick="window.location.reload()">COBA LAGI</button>');
  }
});
