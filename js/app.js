/**
 * Municipal QR Attendance
 * Shared Application Utilities
 * Supabase version
 */

const App = {

  formatDate(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);

    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const y = d.getFullYear();

    return `${m}/${day}/${y}`;
  },


  formatTime(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);

    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12 || 12;

    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  },


  showToast(message, type = 'success') {

    let container =
      document.getElementById('toast-container');

    if (!container) {

      container = document.createElement('div');

      container.id = 'toast-container';

      container.className =
        'toast-container position-fixed top-0 end-0 p-3';

      container.style.zIndex = '9999';

      document.body.appendChild(container);
    }

    const id = 'toast-' + Date.now();

    const bgClass =
      type === 'success'
        ? 'text-bg-success'
        : type === 'error'
          ? 'text-bg-danger'
          : type === 'warning'
            ? 'text-bg-warning'
            : 'text-bg-info';

    container.insertAdjacentHTML(
      'beforeend',
      `
      <div
        id="${id}"
        class="toast align-items-center ${bgClass} border-0"
        role="alert"
      >
        <div class="d-flex">

          <div class="toast-body">
            ${this.escapeHTML(message)}
          </div>

          <button
            type="button"
            class="btn-close btn-close-white me-2 m-auto"
            data-bs-dismiss="toast"
          ></button>

        </div>
      </div>
      `
    );

    const toastEl =
      document.getElementById(id);

    if (
      typeof bootstrap !== 'undefined' &&
      toastEl
    ) {

      const toast =
        new bootstrap.Toast(toastEl, {
          delay: 4000
        });

      toast.show();

      toastEl.addEventListener(
        'hidden.bs.toast',
        () => toastEl.remove()
      );
    }
  },


  showLoading(show = true, text = 'Loading...') {

    let overlay =
      document.getElementById('global-loading');

    if (!overlay && show) {

      overlay =
        document.createElement('div');

      overlay.id = 'global-loading';

      overlay.className = 'global-loading';

      overlay.innerHTML = `
        <div class="loading-content">

          <div
            class="spinner-border text-light"
            role="status"
          ></div>

          <p class="mt-3 mb-0">
            ${this.escapeHTML(text)}
          </p>

        </div>
      `;

      document.body.appendChild(overlay);
    }

    if (overlay) {
      overlay.style.display =
        show ? 'flex' : 'none';
    }
  },


  playSuccessSound() {

    try {

      if (!this.audioCtx) {

        this.audioCtx =
          new (
            window.AudioContext ||
            window.webkitAudioContext
          )();
      }

      if (
        this.audioCtx.state === 'suspended'
      ) {
        this.audioCtx.resume();
      }

      const osc =
        this.audioCtx.createOscillator();

      const gain =
        this.audioCtx.createGain();

      osc.connect(gain);

      gain.connect(
        this.audioCtx.destination
      );

      osc.frequency.value = 880;

      gain.gain.setValueAtTime(
        0.25,
        this.audioCtx.currentTime
      );

      gain.gain.exponentialRampToValueAtTime(
        0.01,
        this.audioCtx.currentTime + 0.15
      );

      osc.start(
        this.audioCtx.currentTime
      );

      osc.stop(
        this.audioCtx.currentTime + 0.15
      );

    } catch {

      const audio =
        document.getElementById(
          'success-sound'
        );

      if (audio) {

        audio.currentTime = 0;

        audio.play().catch(() => {});
      }
    }
  },


  playBeep() {
    this.playSuccessSound();
  },


  getStatusBadge(status) {

    const normalized =
      String(
        status || 'INCOMPLETE'
      ).toUpperCase();

    const map = {
      COMPLETE: 'badge-complete',
      LATE: 'badge-late',
      UNDERTIME: 'badge-undertime',
      INCOMPLETE: 'badge-incomplete',
      PRESENT: 'badge-complete'
    };

    const cls =
      map[normalized] ||
      'badge-incomplete';

    return `
      <span class="badge ${cls}">
        ${this.escapeHTML(normalized)}
      </span>
    `;
  },


  exportToCSV(data, filename) {

    if (
      !data ||
      data.length === 0
    ) {

      this.showToast(
        'No data to export.',
        'warning'
      );

      return;
    }

    const headers = [
      'Office',
      'Full Name',
      'Date',
      'AM IN',
      'AM OUT',
      'PM IN',
      'PM OUT',
      'Hours Rendered',
      'Status'
    ];

    const rows = [
      headers.join(',')
    ];

    data.forEach(row => {

      const values = [
        row.office,
        row.full_name ??
          row.fullName,
        row.date,
        row.am_in ??
          row.amIn,
        row.am_out ??
          row.amOut,
        row.pm_in ??
          row.pmIn,
        row.pm_out ??
          row.pmOut,
        row.hours_rendered ??
          row.hoursRendered,
        row.status
      ];

      rows.push(
        values
          .map(value =>
            `"${String(
              value ?? ''
            ).replace(/"/g, '""')}"`
          )
          .join(',')
      );
    });

    const blob =
      new Blob(
        ['\ufeff' + rows.join('\n')],
        {
          type:
            'text/csv;charset=utf-8;'
        }
      );

    const link =
      document.createElement('a');

    const url =
      URL.createObjectURL(blob);

    link.href = url;

    link.download =
      filename ||
      `attendance_${this
        .formatDate()
        .replace(/\//g, '-')}.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(
      () =>
        URL.revokeObjectURL(url),
      100
    );
  },


  printTable(title, data, summary) {

    const win =
      window.open(
        '',
        '_blank'
      );

    if (!win) {

      this.showToast(
        'Please allow popups to print.',
        'warning'
      );

      return;
    }

    let html = `
      <html>
      <head>

        <title>
          ${this.escapeHTML(title)}
        </title>

        <style>

          body {
            font-family: Arial, sans-serif;
            padding: 20px;
          }

          h1 {
            color: #065f46;
            font-size: 18px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 16px;
            font-size: 12px;
          }

          th,
          td {
            border: 1px solid #ccc;
            padding: 6px 8px;
            text-align: left;
          }

          th {
            background: #065f46;
            color: white;
          }

          .summary {
            margin: 12px 0;
            font-size: 13px;
          }

        </style>

      </head>

      <body>
    `;

    html += `
      <h1>
        ${this.escapeHTML(
          APP_CONFIG.systemName
        )}
      </h1>
    `;

    html += `
      <p>
        ${this.escapeHTML(
          APP_CONFIG.municipalityName
        )}
      </p>
    `;

    html += `
      <h2>
        ${this.escapeHTML(title)}
      </h2>
    `;

    if (summary) {

      html += `
        <div class="summary">

          Total:
          ${summary.totalRecords ||
            data.length}

          |

          Complete:
          ${summary.complete || 0}

          |

          Late:
          ${summary.late || 0}

          |

          Undertime:
          ${summary.undertime || 0}

        </div>
      `;
    }

    html += `
      <table>

        <thead>

          <tr>

            <th>Office</th>
            <th>Employee</th>
            <th>Date</th>
            <th>AM IN</th>
            <th>AM OUT</th>
            <th>PM IN</th>
            <th>PM OUT</th>
            <th>Hours</th>
            <th>Status</th>

          </tr>

        </thead>

        <tbody>
    `;

    data.forEach(row => {

      html += `
        <tr>

          <td>
            ${this.escapeHTML(
              row.office || ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.full_name ??
              row.fullName ??
              ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.date || ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.am_in ??
              row.amIn ??
              ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.am_out ??
              row.amOut ??
              ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.pm_in ??
              row.pmIn ??
              ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.pm_out ??
              row.pmOut ??
              ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.hours_rendered ??
              row.hoursRendered ??
              ''
            )}
          </td>

          <td>
            ${this.escapeHTML(
              row.status || ''
            )}
          </td>

        </tr>
      `;
    });

    html += `
        </tbody>

      </table>

      </body>
      </html>
    `;

    win.document.write(html);

    win.document.close();

    win.focus();

    setTimeout(
      () => win.print(),
      250
    );
  },


  exportToPDF(
    title,
    data,
    summary
  ) {

    this.printTable(
      title,
      data,
      summary
    );
  },


  /*
   * =========================================
   * SIDEBAR USER
   * =========================================
   */

  async initSidebar() {

    let user = null;

    let profile = null;

    try {

      /*
       * Get the currently authenticated
       * Supabase user.
       */

      user =
        await Auth.getCurrentUser();

      /*
       * Get profile from users table.
       */

      profile =
        await Auth.getCurrentProfile();

    } catch (error) {

      console.error(
        'Failed to load user:',
        error
      );
    }


    const userNameEl =
      document.getElementById(
        'sidebar-user-name'
      );

    const userRoleEl =
      document.getElementById(
        'sidebar-user-role'
      );

    const avatarEl =
      document.getElementById(
        'sidebar-avatar'
      );


    /*
     * =========================================
     * NAME
     * =========================================
     */

    const fullName =
      profile?.full_name ||
      profile?.fullName ||
      profile?.name ||
      user?.user_metadata?.full_name ||
      user?.user_metadata?.fullName ||
      user?.email ||
      'User';


    /*
     * =========================================
     * ROLE
     * =========================================
     */

    const role =
      profile?.role ||
      user?.user_metadata?.role ||
      'User';


    /*
     * DISPLAY NAME
     */

    if (userNameEl) {

      userNameEl.textContent =
        fullName;
    }


    /*
     * DISPLAY ROLE
     */

    if (userRoleEl) {

      userRoleEl.textContent =
        role;
    }


    /*
     * DEFAULT AVATAR
     */

    if (avatarEl) {

      avatarEl.src =
        Auth.getBasePath() +
        'assets/profiles/default-avatar.svg';
    }


    /*
     * LOGOUT
     */

    document
      .getElementById('logout-btn')
      ?.addEventListener(
        'click',
        async e => {

          e.preventDefault();

          await Auth.logout();

        }
      );


    /*
     * ACTIVE SIDEBAR LINK
     */

    const currentPage =
      window.location.pathname
        .split('/')
        .pop();


    document
      .querySelectorAll(
        '.sidebar-nav .nav-link'
      )
      .forEach(link => {

        const href =
          link.getAttribute('href');

        if (
          href &&
          href.includes(currentPage)
        ) {

          link.classList.add(
            'active'
          );
        }

      });
  },


  /*
   * =========================================
   * SETTINGS
   * =========================================
   */

  async loadSettings(options = {}) {

    document
      .querySelectorAll(
        '[data-system-name]'
      )
      .forEach(el => {

        el.textContent =
          APP_CONFIG.systemName;

      });


    document
      .querySelectorAll(
        '[data-municipality-name]'
      )
      .forEach(el => {

        el.textContent =
          APP_CONFIG.municipalityName;

      });
  },


  escapeHTML(value) {

    return String(
      value ?? ''
    )
      .replace(
        /&/g,
        '&amp;'
      )
      .replace(
        /</g,
        '&lt;'
      )
      .replace(
        />/g,
        '&gt;'
      )
      .replace(
        /"/g,
        '&quot;'
      )
      .replace(
        /'/g,
        '&#039;'
      );
  }

};