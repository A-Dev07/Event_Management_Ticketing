import { useMemo } from 'react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

// Chart.js is modular — every scale and element must be registered or the
// chart renders blank with no error.
ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Tooltip, Legend, Filler,
);

/*
 * A categorical palette that stays distinguishable in both themes and holds
 * up for viewers with colour vision deficiency — hues are spaced widely and
 * differ in lightness, so they don't collapse into each other.
 */
export const PALETTE = [
  '#161412', '#ff4911', '#2f6bff', '#ffd02f',
  '#00a878', '#e02d3c', '#7a5af8', '#f26bb2',
];

const isDark = () =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

const gridColor = () => (isDark() ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)');
const tickColor = () => (isDark() ? '#94a3b8' : '#64748b');

const baseOptions = () => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  plugins: {
    legend: { labels: { color: tickColor(), usePointStyle: true, boxWidth: 8, padding: 16 } },
    tooltip: {
      backgroundColor: isDark() ? '#1e1b2e' : '#ffffff',
      titleColor: isDark() ? '#f1f5f9' : '#0f172a',
      bodyColor: isDark() ? '#cbd5e1' : '#475569',
      borderColor: gridColor(),
      borderWidth: 1,
      padding: 12,
      cornerRadius: 8,
      displayColors: true,
      boxPadding: 4,
    },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: tickColor() }, border: { color: gridColor() } },
    y: {
      beginAtZero: true,
      grid: { color: gridColor() },
      ticks: { color: tickColor() },
      border: { display: false },
    },
  },
});

/** "2026-07" → "Jul 26" */
const monthLabel = (m) => {
  const [year, month] = m.split('-');
  return `${new Date(year, month - 1).toLocaleString('en', { month: 'short' })} ${year.slice(2)}`;
};

export function RevenueChart({ data = [], height = 280 }) {
  const chart = useMemo(() => ({
    labels: data.map((d) => monthLabel(d.month)),
    datasets: [
      {
        label: 'Revenue (₹)',
        data: data.map((d) => d.revenue),
        borderColor: PALETTE[1],
        backgroundColor: 'rgba(255,73,17,0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 6,
      },
    ],
  }), [data]);

  return <div style={{ height }}><Line data={chart} options={baseOptions()} /></div>;
}

export function TicketsChart({ data = [], height = 280 }) {
  const chart = useMemo(() => ({
    labels: data.map((d) => monthLabel(d.month)),
    datasets: [
      {
        label: 'Tickets sold',
        data: data.map((d) => d.tickets),
        backgroundColor: PALETTE[1],
        borderRadius: 6,
        maxBarThickness: 40,
      },
    ],
  }), [data]);

  return <div style={{ height }}><Bar data={chart} options={baseOptions()} /></div>;
}

export function GrowthChart({ data = [], height = 280 }) {
  const chart = useMemo(() => ({
    labels: data.map((d) => monthLabel(d.month)),
    datasets: [
      {
        label: 'New users',
        data: data.map((d) => d.users),
        borderColor: PALETTE[4],
        backgroundColor: 'rgba(0,168,120,0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 3,
      },
    ],
  }), [data]);

  return <div style={{ height }}><Line data={chart} options={baseOptions()} /></div>;
}

export function BreakdownChart({ data = [], labelKey = 'category', valueKey = 'revenue', height = 280 }) {
  const chart = useMemo(() => ({
    labels: data.map((d) => d[labelKey]),
    datasets: [
      {
        data: data.map((d) => d[valueKey]),
        backgroundColor: PALETTE,
        borderWidth: 0,
        hoverOffset: 8,
      },
    ],
  }), [data, labelKey, valueKey]);

  const options = useMemo(() => {
    const o = baseOptions();
    // A doughnut has no axes; leaving the scales in place logs warnings.
    delete o.scales;
    o.cutout = '62%';
    o.plugins.legend.position = 'right';
    return o;
  }, []);

  return <div style={{ height }}><Doughnut data={chart} options={options} /></div>;
}

/** Shown in place of a chart when there's nothing to plot. */
export function NoChartData({ message = 'No data for this period yet', height = 280 }) {
  return (
    <div
      style={{ height }}
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-400 dark:border-white/10"
    >
      <span className="mb-1 text-2xl" aria-hidden="true">📊</span>
      {message}
    </div>
  );
}
