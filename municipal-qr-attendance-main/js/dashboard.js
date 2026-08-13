/**
 * Dashboard Page
 * Supabase version
 */

const Dashboard = {
  charts: {},

  async init() {
    const authenticated = await Auth.requireAuth();
    if (!authenticated) return;

    App.initSidebar();
    App.loadSettings({ background: true });

    const dateEl = document.getElementById('dashboard-date');
    if (dateEl) {
      dateEl.textContent = App.formatDate();
    }

    document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
      document.body.classList.toggle('sidebar-open');
    });

    this.loadDashboardFast();
  },

  async loadDashboardFast() {
    const date = this.getTodayDate();

    this.renderStats({});
    this.renderCharts({});
    this.renderRecent([]);

    App.showLoading(true, 'Loading dashboard...');

    try {
      const result = await API.getDashboard(date);

      if (result.success) {
        const data = result.data || {};

        this.renderStats(data);
        this.renderCharts(data);
        this.renderRecent(data.recentAttendance || []);
      } else {
        App.showToast(
          result.message || 'Failed to load dashboard.',
          'error'
        );
      }
    } catch (err) {
      console.error('Dashboard error:', err);

      App.showToast(
        err.message || 'Failed to load dashboard.',
        'error'
      );
    } finally {
      App.showLoading(false);
    }
  },

  async loadDashboard() {
    return this.loadDashboardFast();
  },

  getTodayDate() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  },

  renderStats(data = {}) {
    this.setText(
      'stat-present',
      data.presentToday ?? 0
    );

    this.setText(
      'stat-late',
      data.lateToday ?? 0
    );

    this.setText(
      'stat-undertime',
      data.undertime ?? 0
    );

    this.setText(
      'stat-complete',
      data.completeAttendance ?? 0
    );

    this.setText(
      'stat-incomplete',
      data.incompleteAttendance ?? 0
    );

    this.setText(
      'stat-scans',
      data.totalQRScans ?? 0
    );

    const averageHours =
      Number(data.averageHoursRendered ?? 0);

    this.setText(
      'stat-avg-hours',
      Number.isFinite(averageHours)
        ? averageHours.toFixed(2)
        : '0.00'
    );

    this.setText(
      'stat-offices',
      data.activeOffices ?? 0
    );
  },

  setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = value;
    }
  },

  renderCharts(data = {}) {
    const trend =
      Array.isArray(data.attendanceTrend)
        ? data.attendanceTrend
        : [];

    const daily =
      data.dailyAttendance || {
        labels: [],
        data: []
      };

    const office =
      data.officeSummary || {
        labels: [],
        data: []
      };

    const monthly =
      data.monthlyAttendance || {
        labels: [],
        data: []
      };

    this.destroyCharts();

    const trendCanvas =
      document.getElementById('chart-trend');

    const dailyCanvas =
      document.getElementById('chart-daily');

    const officeCanvas =
      document.getElementById('chart-office');

    const monthlyCanvas =
      document.getElementById('chart-monthly');

    const chartDefaults = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        }
      }
    };

    const green = '#10b981';
    const darkGreen = '#065f46';

    if (trendCanvas && typeof Chart !== 'undefined') {
      this.charts.trend = new Chart(
        trendCanvas,
        {
          type: 'line',

          data: {
            labels: trend.map(item =>
              item.date || ''
            ),

            datasets: [
              {
                label: 'Present',
                data: trend.map(item =>
                  item.present ?? 0
                ),
                borderColor: green,
                backgroundColor:
                  'rgba(16,185,129,0.1)',
                fill: true,
                tension: 0.4
              },

              {
                label: 'Late',
                data: trend.map(item =>
                  item.late ?? 0
                ),
                borderColor: '#f59e0b',
                tension: 0.4
              },

              {
                label: 'Complete',
                data: trend.map(item =>
                  item.complete ?? 0
                ),
                borderColor: darkGreen,
                tension: 0.4
              }
            ]
          },

          options: {
            ...chartDefaults,

            plugins: {
              legend: {
                display: true,
                position: 'bottom'
              }
            }
          }
        }
      );
    }

    if (dailyCanvas && typeof Chart !== 'undefined') {
      const labels =
        Array.isArray(daily.labels) &&
        daily.labels.length
          ? daily.labels
          : ['No Data'];

      const values =
        Array.isArray(daily.data) &&
        daily.data.length
          ? daily.data
          : [0];

      this.charts.daily = new Chart(
        dailyCanvas,
        {
          type: 'bar',

          data: {
            labels,

            datasets: [
              {
                label: 'Attendance',
                data: values,
                backgroundColor: green
              }
            ]
          },

          options: chartDefaults
        }
      );
    }

    if (officeCanvas && typeof Chart !== 'undefined') {
      const labels =
        Array.isArray(office.labels) &&
        office.labels.length
          ? office.labels
          : ['No Data'];

      const values =
        Array.isArray(office.data) &&
        office.data.length
          ? office.data
          : [1];

      this.charts.office = new Chart(
        officeCanvas,
        {
          type: 'doughnut',

          data: {
            labels,

            datasets: [
              {
                data: values,

                backgroundColor: [
                  '#10b981',
                  '#059669',
                  '#047857',
                  '#065f46',
                  '#064e3b',
                  '#34d399'
                ]
              }
            ]
          },

          options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
              legend: {
                position: 'bottom'
              }
            }
          }
        }
      );
    }

    if (monthlyCanvas && typeof Chart !== 'undefined') {
      const labels =
        Array.isArray(monthly.labels) &&
        monthly.labels.length
          ? monthly.labels
          : ['No Data'];

      const values =
        Array.isArray(monthly.data) &&
        monthly.data.length
          ? monthly.data
          : [0];

      this.charts.monthly = new Chart(
        monthlyCanvas,
        {
          type: 'bar',

          data: {
            labels,

            datasets: [
              {
                label: 'Attendance',
                data: values,
                backgroundColor: darkGreen
              }
            ]
          },

          options: chartDefaults
        }
      );
    }
  },

  destroyCharts() {
    Object.values(this.charts).forEach(chart => {
      try {
        chart?.destroy();
      } catch (error) {
        console.warn(
          'Failed to destroy chart:',
          error
        );
      }
    });

    this.charts = {};
  },

  renderRecent(records = []) {
    const tbody =
      document.getElementById(
        'recent-attendance-body'
      );

    if (!tbody) return;

    if (!records.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9"
              class="text-center text-muted py-4">
            No attendance records yet.
          </td>
        </tr>
      `;

      return;
    }

    tbody.innerHTML =
      records.map(record => {

        const office =
          this.escapeHTML(
            record.office || ''
          );

        const fullName =
          this.escapeHTML(
            record.full_name ||
            record.fullName ||
            ''
          );

        const date =
          this.escapeHTML(
            record.date || ''
          );

        const amIn =
          this.escapeHTML(
            record.am_in ||
            record.amIn ||
            '—'
          );

        const amOut =
          this.escapeHTML(
            record.am_out ||
            record.amOut ||
            '—'
          );

        const pmIn =
          this.escapeHTML(
            record.pm_in ||
            record.pmIn ||
            '—'
          );

        const pmOut =
          this.escapeHTML(
            record.pm_out ||
            record.pmOut ||
            '—'
          );

        const hours =
          record.hours_rendered ??
          record.hoursRendered ??
          '—';

        const status =
          record.status ||
          'PRESENT';

        return `
          <tr>
            <td>${office}</td>
            <td>${fullName}</td>
            <td>${date}</td>
            <td>${amIn}</td>
            <td>${amOut}</td>
            <td>${pmIn}</td>
            <td>${pmOut}</td>
            <td>${hours}</td>
            <td>
              ${App.getStatusBadge(status)}
            </td>
          </tr>
        `;

      }).join('');
  },

  escapeHTML(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
};

document.addEventListener(
  'DOMContentLoaded',
  () => Dashboard.init()
);