/**
 * Reports Page
 * Supabase version
 */

const Reports = {
  records: [],
  summary: null,

  async init() {
    const authenticated = await Auth.requireAuth();
    if (!authenticated) return;

    App.initSidebar();
    App.loadSettings({ background: true });

    document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
      document.body.classList.toggle('sidebar-open');
    });

    const today = new Date();

    document.getElementById('report-date').value =
      today.toISOString().split('T')[0];

    document.getElementById('report-month').value =
      `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

    document.getElementById('report-year').value =
      today.getFullYear();

    document.getElementById('report-type')
      ?.addEventListener('change', () => this.toggleReportFilters());

    document.getElementById('btn-generate')
      ?.addEventListener('click', () => this.generateReport());

    document.getElementById('btn-export-excel')
      ?.addEventListener('click', () => this.exportExcel());

    document.getElementById('btn-export-pdf')
      ?.addEventListener('click', () => this.exportPDF());

    document.getElementById('btn-print')
      ?.addEventListener('click', () => this.printReport());

    await this.loadOffices();

    this.toggleReportFilters();
  },

  toggleReportFilters() {
    const type =
      document.getElementById('report-type')?.value;

    const dateGroup =
      document.getElementById('report-date-group');

    const monthGroup =
      document.getElementById('report-month-group');

    const yearGroup =
      document.getElementById('report-year-group');

    const officeGroup =
      document.getElementById('report-office-group');

    if (dateGroup) {
      dateGroup.style.display =
        ['daily', 'weekly', 'late', 'undertime', 'office']
          .includes(type)
          ? 'block'
          : 'none';
    }

    if (monthGroup) {
      monthGroup.style.display =
        type === 'monthly'
          ? 'block'
          : 'none';
    }

    if (yearGroup) {
      yearGroup.style.display =
        type === 'yearly'
          ? 'block'
          : 'none';
    }

    if (officeGroup) {
      officeGroup.style.display =
        type === 'office'
          ? 'block'
          : 'none';
    }
  },

  async loadOffices() {
    try {
      const result = await API.getReports({});

      if (!result.success) return;

      const offices = [
        ...new Set(
          (result.data || [])
            .map(record => record.office)
            .filter(Boolean)
        )
      ].sort();

      const select =
        document.getElementById('report-office');

      if (!select) return;

      offices.forEach(office => {
        const option =
          document.createElement('option');

        option.value = office;
        option.textContent = office;

        select.appendChild(option);
      });

    } catch (error) {
      console.error(
        'Failed to load report offices:',
        error
      );
    }
  },

  buildParams() {
    const type =
      document.getElementById('report-type')?.value;

    const params = {
      reportType: type
    };

    if (
      ['daily', 'weekly', 'late', 'undertime', 'office']
        .includes(type)
    ) {
      const dateVal =
        document.getElementById('report-date')?.value;

      if (dateVal) {
        params.date = dateVal;
      }
    }

    if (type === 'monthly') {
      const monthVal =
        document.getElementById('report-month')?.value;

      if (monthVal) {
        const [year, month] =
          monthVal.split('-');

        params.year = year;
        params.month = month;
      }
    }

    if (type === 'yearly') {
      params.year =
        document.getElementById('report-year')?.value;
    }

    if (type === 'office') {
      params.office =
        document.getElementById('report-office')?.value;
    }

    return params;
  },

  async generateReport() {
    App.showLoading(true, 'Generating report...');

    try {
      const params = this.buildParams();

      const result =
        await API.getReports(params);

      if (result.success) {
        this.records = result.data || [];

        this.summary =
          this.createSummary(this.records);

        this.renderReport(params.reportType);

      } else {
        this.records = [];
        this.summary = null;

        App.showToast(
          result.message ||
          'Failed to generate report.',
          'error'
        );

        this.renderReport(params.reportType);
      }

    } catch (error) {
      console.error(
        'Report error:',
        error
      );

      this.records = [];
      this.summary = null;

      App.showToast(
        error.message ||
        'Failed to generate report.',
        'error'
      );

    } finally {
      App.showLoading(false);
    }
  },

  createSummary(records) {
    let complete = 0;
    let late = 0;
    let undertime = 0;

    records.forEach(record => {

      const completeAttendance =
        !!record.am_in &&
        !!record.am_out &&
        !!record.pm_in &&
        !!record.pm_out;

      if (completeAttendance) {
        complete++;
      }

      const status =
        String(
          record.status || ''
        ).toLowerCase();

      if (
        status.includes('late')
      ) {
        late++;
      }

      if (
        status.includes('undertime')
      ) {
        undertime++;
      }

      /*
       * Also treat incomplete
       * attendance as undertime.
       */
      if (
        !completeAttendance &&
        !status.includes('late')
      ) {
        if (
          record.am_in ||
          record.pm_in
        ) {
          undertime++;
        }
      }
    });

    return {
      totalRecords: records.length,
      complete,
      late,
      undertime
    };
  },

  renderReport(type) {
    const titles = {
      daily: 'Daily Report',
      weekly: 'Weekly Report',
      monthly: 'Monthly Report',
      yearly: 'Yearly Report',
      office: 'Office Attendance Report',
      late: 'Late Employees Report',
      undertime: 'Undertime Report'
    };

    const title =
      titles[type] || 'Report Results';

    const titleEl =
      document.getElementById('report-title');

    if (titleEl) {
      titleEl.textContent = title;
    }

    if (this.summary) {
      const summaryEl =
        document.getElementById('report-summary');

      if (summaryEl) {
        summaryEl.style.display = 'flex';
      }

      const total =
        document.getElementById('sum-total');

      const complete =
        document.getElementById('sum-complete');

      const late =
        document.getElementById('sum-late');

      const undertime =
        document.getElementById('sum-undertime');

      if (total) {
        total.textContent =
          this.summary.totalRecords ?? 0;
      }

      if (complete) {
        complete.textContent =
          this.summary.complete ?? 0;
      }

      if (late) {
        late.textContent =
          this.summary.late ?? 0;
      }

      if (undertime) {
        undertime.textContent =
          this.summary.undertime ?? 0;
      }
    }

    const tbody =
      document.getElementById(
        'report-table-body'
      );

    if (!tbody) return;

    if (!this.records.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9"
              class="text-center text-muted py-4">
            No records found for this report.
          </td>
        </tr>
      `;

      return;
    }

    tbody.innerHTML =
      this.records.map(record => {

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
  },

  exportExcel() {
    if (!this.records.length) {
      App.showToast(
        'Generate a report first.',
        'warning'
      );
      return;
    }

    const title =
      document
        .getElementById('report-title')
        .textContent
        .replace(/\s+/g, '_')
        .toLowerCase();

    App.exportToCSV(
      this.records,
      `${title}_${App.formatDate()
        .replace(/\//g, '-')}.csv`
    );
  },

  exportPDF() {
    if (!this.records.length) {
      App.showToast(
        'Generate a report first.',
        'warning'
      );
      return;
    }

    App.exportToPDF(
      document.getElementById(
        'report-title'
      ).textContent,
      this.records,
      this.summary
    );
  },

  printReport() {
    if (!this.records.length) {
      App.showToast(
        'Generate a report first.',
        'warning'
      );
      return;
    }

    App.printTable(
      document.getElementById(
        'report-title'
      ).textContent,
      this.records,
      this.summary
    );
  }
};

document.addEventListener(
  'DOMContentLoaded',
  () => Reports.init()
);