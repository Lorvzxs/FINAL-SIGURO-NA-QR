/**
 * Attendance Records Page
 * Supabase version
 */

const Attendance = {
  records: [],

  async init() {

    const authenticated = await Auth.requireAuth();

    if (!authenticated) return;

    App.initSidebar();

    App.loadSettings({
      background: true
    });

    document
      .getElementById('sidebar-toggle')
      ?.addEventListener('click', () => {
        document.body.classList.toggle('sidebar-open');
      });


    const today = new Date();

    const dateInput =
      document.getElementById('filter-date');

    const monthInput =
      document.getElementById('filter-month');

    if (dateInput) {
      dateInput.value =
        today.toISOString().split('T')[0];
    }

    if (monthInput) {
      monthInput.value =
        `${today.getFullYear()}-${String(
          today.getMonth() + 1
        ).padStart(2, '0')}`;
    }


    document
      .getElementById('view-type')
      ?.addEventListener(
        'change',
        () => this.toggleViewFilters()
      );

    document
      .getElementById('btn-filter')
      ?.addEventListener(
        'click',
        () => this.loadRecords()
      );

    document
      .getElementById('btn-export-excel')
      ?.addEventListener(
        'click',
        () => this.exportExcel()
      );

    document
      .getElementById('btn-export-pdf')
      ?.addEventListener(
        'click',
        () => this.exportPDF()
      );

    document
      .getElementById('btn-print')
      ?.addEventListener(
        'click',
        () => this.printRecords()
      );


    this.toggleViewFilters();

    await this.loadOffices();

    await this.loadRecords();
  },


  toggleViewFilters() {

    const view =
      document.getElementById(
        'view-type'
      )?.value;


    const dateGroup =
      document.getElementById(
        'filter-date-group'
      );

    const monthGroup =
      document.getElementById(
        'filter-month-group'
      );


    if (dateGroup) {
      dateGroup.style.display =
        view === 'daily'
          ? 'block'
          : 'none';
    }

    if (monthGroup) {
      monthGroup.style.display =
        view === 'monthly'
          ? 'block'
          : 'none';
    }
  },


  async loadOffices() {

    try {

      const result =
        await API.getAttendance({});


      if (
        !result.success ||
        !result.data
      ) {
        return;
      }


      const offices = [
        ...new Set(
          result.data
            .map(record => record.office)
            .filter(Boolean)
        )
      ].sort();


      const select =
        document.getElementById(
          'filter-office'
        );


      if (!select) return;


      /*
       * Prevent duplicate office options
       */
      const existingValues =
        new Set(
          [...select.options]
            .map(option => option.value)
        );


      offices.forEach(office => {

        if (
          existingValues.has(office)
        ) {
          return;
        }


        const option =
          document.createElement('option');

        option.value = office;
        option.textContent = office;

        select.appendChild(option);
      });


    } catch (error) {

      console.error(
        'Failed to load offices:',
        error
      );
    }
  },


  buildParams() {

    const view =
      document.getElementById(
        'view-type'
      )?.value || 'daily';


    const params = {

      search:
        document.getElementById(
          'filter-search'
        )?.value.trim() || '',

      office:
        document.getElementById(
          'filter-office'
        )?.value || '',

      view
    };


    /*
     * DAILY
     */
    if (view === 'daily') {

      const dateVal =
        document.getElementById(
          'filter-date'
        )?.value;


      if (dateVal) {
        params.date = dateVal;
      }
    }


    /*
     * MONTHLY
     */
    if (view === 'monthly') {

      const monthVal =
        document.getElementById(
          'filter-month'
        )?.value;


      if (monthVal) {

        const [
          year,
          month
        ] = monthVal.split('-');


        params.year = year;

        params.monthNum = month;
      }
    }


    return params;
  },


  async loadRecords() {

    App.showLoading(true);


    try {

      const params =
        this.buildParams();


      const result =
        await API.getAttendance(
          params
        );


      if (result.success) {

        this.records =
          Array.isArray(result.data)
            ? result.data
            : [];


        this.renderTable();

      } else {

        this.records = [];

        this.renderTable();


        App.showToast(
          result.message ||
            'Failed to load records.',
          'error'
        );
      }


    } catch (error) {

      console.error(
        'Attendance loading error:',
        error
      );


      this.records = [];

      this.renderTable();


      App.showToast(
        error.message ||
          'Failed to load attendance records.',
        'error'
      );


    } finally {

      App.showLoading(false);
    }
  },


  renderTable() {

    const tbody =
      document.getElementById(
        'attendance-table-body'
      );


    const count =
      document.getElementById(
        'record-count'
      );


    if (!tbody) return;


    if (count) {

      count.textContent =
        `Showing ${this.records.length} records`;
    }


    if (!this.records.length) {

      tbody.innerHTML = `
        <tr>
          <td
            colspan="9"
            class="text-center text-muted py-4"
          >
            No records found.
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

    App.exportToCSV(
      this.records,
      `attendance_${App.formatDate()
        .replace(/\//g, '-')}.csv`
    );
  },


  exportPDF() {

    App.exportToPDF(
      'Attendance Records',
      this.records
    );
  },


  printRecords() {

    App.printTable(
      'Attendance Records',
      this.records
    );
  }
};


document.addEventListener(
  'DOMContentLoaded',
  () => Attendance.init()
);