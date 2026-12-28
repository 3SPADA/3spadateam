// Load Chart.js only on pages and states that actually render a chart.
window.load3spadaChart = function() {
  if (window.Chart) return Promise.resolve(window.Chart);
  if (window.__3spadaChartPromise) return window.__3spadaChartPromise;

  window.__3spadaChartPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.5.1/chart.umd.min.js';
    script.onload = () => window.Chart ? resolve(window.Chart) : reject(new Error('Chart.js tidak tersedia'));
    script.onerror = () => {
      window.__3spadaChartPromise = null;
      reject(new Error('Gagal memuat Chart.js'));
    };
    document.head.appendChild(script);
  });

  return window.__3spadaChartPromise;
};
