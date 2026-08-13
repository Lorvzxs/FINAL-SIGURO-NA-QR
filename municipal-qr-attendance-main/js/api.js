/**
 * Municipal QR Attendance
 * Supabase API Client
 * Fully Supabase-based
 */

const API = {

  _cache: {},
  _pending: {},

  /* =========================================================
     CONFIGURATION
  ========================================================= */

  isConfigured() {
    return (
      typeof supabaseClient !== 'undefined' &&
      supabaseClient &&
      typeof supabaseClient.from === 'function' &&
      supabaseClient.auth &&
      typeof supabaseClient.auth.getSession === 'function'
    );
  },

  /* =========================================================
     CACHE
  ========================================================= */

  clearCache(key = null) {
    if (key) {
      delete this._cache[key];

      try {
        sessionStorage.removeItem('mqams_cache_' + key);
      } catch (error) {}

      return;
    }

    this._cache = {};

    try {
      Object.keys(sessionStorage)
        .filter(key => key.startsWith('mqams_cache_'))
        .forEach(key => {
          sessionStorage.removeItem(key);
        });
    } catch (error) {}
  },

  _getCacheTTL(key) {
    if (key === 'settings') {
      return 5 * 60 * 1000;
    }

    if (key.startsWith('dashboard_')) {
      return 30 * 1000;
    }

    return 30 * 1000;
  },

  _getCached(key) {
    const entry = this._cache[key];

    if (!entry) {
      return null;
    }

    if (
      Date.now() - entry.ts >
      this._getCacheTTL(key)
    ) {
      delete this._cache[key];
      return null;
    }

    return entry.data;
  },

  _loadSessionCache(key) {
    try {
      const raw =
        sessionStorage.getItem(
          'mqams_cache_' + key
        );

      if (!raw) {
        return null;
      }

      const entry = JSON.parse(raw);

      if (
        Date.now() - entry.ts >
        this._getCacheTTL(key)
      ) {
        sessionStorage.removeItem(
          'mqams_cache_' + key
        );

        return null;
      }

      this._cache[key] = entry;

      return entry.data;

    } catch (error) {
      return null;
    }
  },

  _setCached(key, data) {
    const entry = {
      data,
      ts: Date.now()
    };

    this._cache[key] = entry;

    try {
      sessionStorage.setItem(
        'mqams_cache_' + key,
        JSON.stringify(entry)
      );
    } catch (error) {}
  },

  /* =========================================================
     AUTH
  ========================================================= */

  async getCurrentUser() {
    try {
      if (!this.isConfigured()) {
        console.error(
          'Supabase client is not configured.'
        );

        return null;
      }

      const {
        data,
        error
      } =
        await supabaseClient.auth.getUser();

      if (error) {
        console.error(
          'getCurrentUser error:',
          error
        );

        return null;
      }

      return data?.user || null;

    } catch (error) {
      console.error(
        'Failed to get current user:',
        error
      );

      return null;
    }
  },

  async getSession() {
    try {
      if (!this.isConfigured()) {
        return null;
      }

      const {
        data,
        error
      } =
        await supabaseClient.auth.getSession();

      if (error) {
        console.error(
          'getSession error:',
          error
        );

        return null;
      }

      return data?.session || null;

    } catch (error) {
      console.error(
        'Failed to get session:',
        error
      );

      return null;
    }
  },

  /* =========================================================
     LOGIN
  ========================================================= */

  async login(email, password) {
    try {
      if (!this.isConfigured()) {
        return {
          success: false,
          message:
            'Supabase is not configured correctly.'
        };
      }

      const {
        data,
        error
      } =
        await supabaseClient.auth.signInWithPassword({
          email: String(email || '').trim(),
          password
        });

      if (error) {
        console.error(
          'Supabase login error:',
          error
        );

        return {
          success: false,
          message: error.message
        };
      }

      this.clearCache();

      return {
        success: true,
        session: data?.session || null,
        user: data?.user || null
      };

    } catch (error) {
      console.error(
        'Login error:',
        error
      );

      return {
        success: false,
        message:
          error.message ||
          'Unable to connect to Supabase.'
      };
    }
  },

  /* =========================================================
     QR PARSER
     
     SUPPORTED FORMAT:

     HRMO-ESGUERA, LORVY

     RESULT:

     office = HRMO
     full_name = ESGUERA, LORVY
  ========================================================= */

  parseQRData(qrData) {

    const raw =
      String(qrData || '').trim();

    if (!raw) {
      return {
        office: '',
        full_name: ''
      };
    }

    /* JSON */

    try {
      const parsed = JSON.parse(raw);

      if (
        parsed &&
        typeof parsed === 'object'
      ) {

        return {
          office: String(
            parsed.office ||
            parsed.Office ||
            parsed.department ||
            parsed.Department ||
            ''
          ).trim(),

          full_name: String(
            parsed.full_name ||
            parsed.fullName ||
            parsed.name ||
            parsed.Name ||
            ''
          ).trim()
        };
      }

    } catch (error) {}

    /* OFFICE-NAME */

    const firstHyphen =
      raw.indexOf('-');

    if (firstHyphen > 0) {

      const office =
        raw
          .substring(
            0,
            firstHyphen
          )
          .trim();

      const fullName =
        raw
          .substring(
            firstHyphen + 1
          )
          .trim();

      if (office && fullName) {
        return {
          office,
          full_name: fullName
        };
      }
    }

    /* OFFICE|NAME */

    if (raw.includes('|')) {

      const parts =
        raw
          .split('|')
          .map(part => part.trim());

      return {
        office: parts[0] || '',
        full_name:
          parts
            .slice(1)
            .join('|')
            .trim()
      };
    }

    /* OFFICE + NAME ON SEPARATE LINES */

    if (raw.includes('\n')) {

      const parts =
        raw
          .split(/\r?\n/)
          .map(part => part.trim())
          .filter(Boolean);

      if (parts.length >= 2) {

        return {
          office: parts[0],
          full_name:
            parts
              .slice(1)
              .join(' ')
              .trim()
        };
      }
    }

    /* NAME ONLY */

    return {
      office: '',
      full_name: raw
    };
  },

  /* =========================================================
     TIME
  ========================================================= */

  timeToMinutes(time) {

    const raw =
      String(time || '')
        .trim()
        .toUpperCase();

    const match =
      raw.match(
        /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/
      );

    if (!match) {
      return null;
    }

    let hours =
      Number(match[1]);

    const minutes =
      Number(match[2]);

    const period =
      match[3];

    if (
      period === 'AM' &&
      hours === 12
    ) {
      hours = 0;
    }

    if (
      period === 'PM' &&
      hours !== 12
    ) {
      hours += 12;
    }

    return (
      hours * 60 +
      minutes
    );
  },

  calculateHours(start, end) {

    if (!start || !end) {
      return 0;
    }

    const startMinutes =
      this.timeToMinutes(start);

    const endMinutes =
      this.timeToMinutes(end);

    if (
      startMinutes === null ||
      endMinutes === null
    ) {
      return 0;
    }

    const difference =
      endMinutes - startMinutes;

    if (difference < 0) {
      return 0;
    }

    return difference / 60;
  },

  /* =========================================================
     STATUS
  ========================================================= */

  calculateStatus(record) {

    if (
      record.am_in &&
      record.am_out &&
      record.pm_in &&
      record.pm_out
    ) {
      return 'PRESENT';
    }

    if (
      record.am_in ||
      record.pm_in
    ) {
      return 'PRESENT';
    }

    return 'INCOMPLETE';
  },

  /* =========================================================
     SAVE ATTENDANCE
  ========================================================= */

  async saveAttendance(qrData, scanType) {

    try {

      if (!this.isConfigured()) {
        return {
          success: false,
          message:
            'Supabase is not configured correctly.'
        };
      }

      const session =
        await this.getSession();

      if (!session?.user) {
        return {
          success: false,
          message:
            'You must be logged in to record attendance.'
        };
      }

      if (!qrData) {
        return {
          success: false,
          message:
            'Invalid QR code.'
        };
      }

      if (!scanType) {
        return {
          success: false,
          message:
            'Please select a scan type.'
        };
      }

      /* DATE */

      const now = new Date();

      const today =
        `${now.getFullYear()}-${String(
          now.getMonth() + 1
        ).padStart(2, '0')}-${String(
          now.getDate()
        ).padStart(2, '0')}`;

      /* QR */

      const person =
        this.parseQRData(qrData);

      console.log(
        'Parsed QR:',
        person
      );

      if (!person.full_name) {
        return {
          success: false,
          message:
            'Could not identify the employee from the QR code.'
        };
      }

      /* SCAN TYPE */

      const type =
        String(scanType)
          .trim()
          .toUpperCase()
          .replace(/_/g, ' ');

      let timeColumn = null;

      if (
        type === 'AM IN' ||
        type === 'AM-IN' ||
        type === 'AMIN'
      ) {
        timeColumn = 'am_in';

      } else if (
        type === 'AM OUT' ||
        type === 'AM-OUT' ||
        type === 'AMOUT'
      ) {
        timeColumn = 'am_out';

      } else if (
        type === 'PM IN' ||
        type === 'PM-IN' ||
        type === 'PMIN'
      ) {
        timeColumn = 'pm_in';

      } else if (
        type === 'PM OUT' ||
        type === 'PM-OUT' ||
        type === 'PMOUT'
      ) {
        timeColumn = 'pm_out';
      }

      if (!timeColumn) {
        return {
          success: false,
          message:
            `Invalid scan type: ${scanType}`
        };
      }

      /* TIME */

      const currentTime =
        now.toLocaleTimeString(
          'en-US',
          {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }
        );

      /* FIND TODAY'S RECORD */

      let query =
        supabaseClient
          .from('attendance')
          .select('*')
          .eq('date', today)
          .eq(
            'full_name',
            person.full_name
          );

      if (person.office) {
        query =
          query.eq(
            'office',
            person.office
          );
      }

      const {
        data: existingRecords,
        error: findError
      } =
        await query
          .order(
            'created_at',
            {
              ascending: false
            }
          )
          .limit(1);

      if (findError) {
        return {
          success: false,
          message:
            findError.message
        };
      }

      const existing =
        existingRecords?.[0] || null;

      /* DUPLICATE */

      if (
        existing &&
        existing[timeColumn]
      ) {
        return {
          success: false,
          message:
            `${scanType} has already been recorded for ${person.full_name}.`
        };
      }

      /* UPDATE */

      if (existing) {

        const updateData = {
          [timeColumn]:
            currentTime,

          updated_at:
            new Date().toISOString()
        };

        const updatedRecord = {
          ...existing,
          ...updateData
        };

        if (
          updatedRecord.am_in &&
          updatedRecord.am_out
        ) {

          let totalHours =
            this.calculateHours(
              updatedRecord.am_in,
              updatedRecord.am_out
            );

          if (
            updatedRecord.pm_in &&
            updatedRecord.pm_out
          ) {
            totalHours +=
              this.calculateHours(
                updatedRecord.pm_in,
                updatedRecord.pm_out
              );
          }

          updateData.hours_rendered =
            Number(
              totalHours.toFixed(2)
            );
        }

        updateData.status =
          this.calculateStatus(
            updatedRecord
          );

        const {
          data,
          error
        } =
          await supabaseClient
            .from('attendance')
            .update(updateData)
            .eq('id', existing.id)
            .select()
            .single();

        if (error) {
          return {
            success: false,
            message:
              error.message
          };
        }

        this.clearCache();

        return {
          success: true,
          data
        };
      }

      /* INSERT */

      const newRecord = {

        office:
          person.office || '',

        full_name:
          person.full_name,

        date:
          today,

        am_in: null,
        am_out: null,
        pm_in: null,
        pm_out: null,

        hours_rendered: 0,

        status: 'PRESENT',

        created_by:
          session.user.id
      };

      newRecord[timeColumn] =
        currentTime;

      const {
        data,
        error
      } =
        await supabaseClient
          .from('attendance')
          .insert(newRecord)
          .select()
          .single();

      if (error) {
        return {
          success: false,
          message:
            error.message
        };
      }

      this.clearCache();

      return {
        success: true,
        data
      };

    } catch (error) {

      console.error(
        'saveAttendance error:',
        error
      );

      return {
        success: false,
        message:
          error.message ||
          'Failed to save attendance.'
      };
    }
  },

  /* =========================================================
     GET ATTENDANCE
  ========================================================= */

  async getAttendance(params = {}) {

    try {

      if (!this.isConfigured()) {
        return {
          success: false,
          message:
            'Supabase is not configured correctly.'
        };
      }

      let query =
        supabaseClient
          .from('attendance')
          .select('*');

      /* DATE */

      if (params.date) {

        let date =
          String(params.date).trim();

        if (date.includes('/')) {

          const [
            month,
            day,
            year
          ] =
            date.split('/');

          date =
            `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }

        query =
          query.eq(
            'date',
            date
          );
      }

      /* YEAR + MONTH */

      if (
        params.year &&
        params.monthNum
      ) {

        const year =
          Number(params.year);

        const month =
          Number(params.monthNum);

        const startDate =
          `${year}-${String(month).padStart(2, '0')}-01`;

        const nextMonth =
          new Date(
            year,
            month,
            1
          );

        const endDate =
          `${nextMonth.getFullYear()}-${String(
            nextMonth.getMonth() + 1
          ).padStart(2, '0')}-01`;

        query =
          query
            .gte(
              'date',
              startDate
            )
            .lt(
              'date',
              endDate
            );
      }

      /* OFFICE */

      if (params.office) {
        query =
          query.eq(
            'office',
            params.office
          );
      }

      query =
        query.order(
          'date',
          {
            ascending: false
          }
        );

      const {
        data,
        error
      } =
        await query;

      if (error) {

        console.error(
          'getAttendance error:',
          error
        );

        return {
          success: false,
          message:
            error.message
        };
      }

      let records =
        Array.isArray(data)
          ? data
          : [];

      /* SEARCH */

      if (params.search) {

        const search =
          String(params.search)
            .trim()
            .toLowerCase();

        records =
          records.filter(record => {

            const name =
              String(
                record.full_name || ''
              ).toLowerCase();

            const office =
              String(
                record.office || ''
              ).toLowerCase();

            return (
              name.includes(search) ||
              office.includes(search)
            );
          });
      }

      return {
        success: true,
        data: records
      };

    } catch (error) {

      console.error(
        'getAttendance error:',
        error
      );

      return {
        success: false,
        message:
          error.message ||
          'Failed to load attendance records.'
      };
    }
  },

  /* =========================================================
     DASHBOARD
  ========================================================= */

  async getDashboard(date) {

    const cacheKey =
      'dashboard_' + (date || '');

    const cached =
      this._getCached(cacheKey) ||
      this._loadSessionCache(cacheKey);

    if (cached) {
      return cached;
    }

    try {

      const result =
        await this.getAttendance({
          date
        });

      if (!result.success) {
        return result;
      }

      const records =
        result.data || [];

      /* BASIC STATS */

      const presentToday =
        records.filter(record =>
          record.status === 'PRESENT'
        ).length;

      const completeAttendance =
        records.filter(record =>
          record.am_in &&
          record.am_out &&
          record.pm_in &&
          record.pm_out
        ).length;

      const incompleteAttendance =
        records.filter(record =>
          !(
            record.am_in &&
            record.am_out &&
            record.pm_in &&
            record.pm_out
          )
        ).length;

      /* TOTAL SCANS */

      const totalQRScans =
        records.reduce(
          (total, record) => {

            let count = 0;

            if (record.am_in) count++;
            if (record.am_out) count++;
            if (record.pm_in) count++;
            if (record.pm_out) count++;

            return total + count;
          },
          0
        );

      /* LATE */

      const lateToday =
        records.filter(record => {

          if (!record.am_in) {
            return false;
          }

          const minutes =
            this.timeToMinutes(
              record.am_in
            );

          return (
            minutes !== null &&
            minutes > 480
          );

        }).length;

      /* UNDERTIME */

      const undertime =
        records.filter(record => {

          const hours =
            Number(
              record.hours_rendered || 0
            );

          return (
            hours > 0 &&
            hours < 8
          );

        }).length;

      /* AVERAGE HOURS */

      const hourValues =
        records
          .map(record =>
            Number(
              record.hours_rendered || 0
            )
          )
          .filter(hours => hours > 0);

      const averageHoursRendered =
        hourValues.length
          ? hourValues.reduce(
              (sum, hours) =>
                sum + hours,
              0
            ) / hourValues.length
          : 0;

      /* ACTIVE OFFICES */

      const offices =
        new Set(
          records
            .map(record =>
              String(
                record.office || ''
              ).trim()
            )
            .filter(Boolean)
        );

      const activeOffices =
        offices.size;

      /* OFFICE SUMMARY */

      const officeMap = {};

      records.forEach(record => {

        const office =
          String(
            record.office || 'Unknown'
          ).trim() || 'Unknown';

        officeMap[office] =
          (officeMap[office] || 0) + 1;

      });

      const officeSummary = {
        labels:
          Object.keys(officeMap),

        data:
          Object.values(officeMap)
      };

      /* TODAY'S ATTENDANCE */

      const dailyAttendance = {
        labels: [date || 'Today'],
        data: [records.length]
      };

      /* MONTHLY */

      const monthlyAttendance = {
        labels: [date || ''],
        data: [records.length]
      };

      /* TREND */

      const attendanceTrend = [
        {
          date: date || '',
          present: presentToday,
          late: lateToday,
          complete:
            completeAttendance
        }
      ];

      /* RECENT */

      const recentAttendance =
        [...records]
          .sort((a, b) => {

            const aTime =
              new Date(
                a.created_at || 0
              ).getTime();

            const bTime =
              new Date(
                b.created_at || 0
              ).getTime();

            return bTime - aTime;
          })
          .slice(0, 10);

      const dashboardResult = {

        success: true,

        data: {

          presentToday,

          lateToday,

          undertime,

          completeAttendance,

          incompleteAttendance,

          totalQRScans,

          averageHoursRendered,

          activeOffices,

          attendanceTrend,

          dailyAttendance,

          officeSummary,

          monthlyAttendance,

          recentAttendance
        }
      };

      this._setCached(
        cacheKey,
        dashboardResult
      );

      return dashboardResult;

    } catch (error) {

      console.error(
        'getDashboard error:',
        error
      );

      return {
        success: false,
        message:
          error.message ||
          'Failed to load dashboard.'
      };
    }
  },

  /* =========================================================
     REPORTS
  ========================================================= */

  async getReports(params = {}) {

    try {

      if (!this.isConfigured()) {
        return {
          success: false,
          message:
            'Supabase is not configured correctly.'
        };
      }

      let query =
        supabaseClient
          .from('attendance')
          .select('*');

      /* DATE FROM */

      if (params.dateFrom) {
        query =
          query.gte(
            'date',
            params.dateFrom
          );
      }

      /* DATE TO */

      if (params.dateTo) {
        query =
          query.lte(
            'date',
            params.dateTo
          );
      }

      /* OFFICE */

      if (params.office) {
        query =
          query.eq(
            'office',
            params.office
          );
      }

      /* SEARCH */

      query =
        query.order(
          'date',
          {
            ascending: false
          }
        );

      const {
        data,
        error
      } =
        await query;

      if (error) {

        console.error(
          'getReports error:',
          error
        );

        return {
          success: false,
          message:
            error.message
        };
      }

      let records =
        data || [];

      if (params.search) {

        const search =
          String(
            params.search
          )
            .trim()
            .toLowerCase();

        records =
          records.filter(record => {

            const name =
              String(
                record.full_name || ''
              ).toLowerCase();

            const office =
              String(
                record.office || ''
              ).toLowerCase();

            return (
              name.includes(search) ||
              office.includes(search)
            );
          });
      }

      return {
        success: true,
        data: records
      };

    } catch (error) {

      console.error(
        'Reports error:',
        error
      );

      return {
        success: false,
        message:
          error.message ||
          'Failed to load reports.'
      };
    }
  },

  /* =========================================================
     SETTINGS
  ========================================================= */

  async getSettings() {

    const cacheKey =
      'settings';

    const cached =
      this._getCached(cacheKey) ||
      this._loadSessionCache(cacheKey);

    if (cached) {
      return cached;
    }

    try {

      const {
        data,
        error
      } =
        await supabaseClient
          .from('settings')
          .select('*');

      if (error) {
        return {
          success: false,
          message:
            error.message
        };
      }

      const result = {
        success: true,
        data: data || []
      };

      this._setCached(
        cacheKey,
        result
      );

      return result;

    } catch (error) {

      return {
        success: false,
        message:
          error.message
      };
    }
  },

  async saveSettings(settings) {

    try {

      this.clearCache(
        'settings'
      );

      const {
        data,
        error
      } =
        await supabaseClient
          .from('settings')
          .upsert(settings)
          .select();

      if (error) {
        return {
          success: false,
          message:
            error.message
        };
      }

      return {
        success: true,
        data
      };

    } catch (error) {

      return {
        success: false,
        message:
          error.message
      };
    }
  },

  /* =========================================================
     BACKUP
  ========================================================= */

  async backupDatabase() {

    try {

      const {
        data,
        error
      } =
        await supabaseClient
          .from('attendance')
          .select('*');

      if (error) {
        return {
          success: false,
          message:
            error.message
        };
      }

      return {
        success: true,
        data: data || []
      };

    } catch (error) {

      return {
        success: false,
        message:
          error.message
      };
    }
  },

  /* =========================================================
     RESTORE
  ========================================================= */

  async restoreDatabase(data) {

    try {

      if (!Array.isArray(data)) {
        return {
          success: false,
          message:
            'Invalid restore data.'
        };
      }

      const {
        data: inserted,
        error
      } =
        await supabaseClient
          .from('attendance')
          .insert(data)
          .select();

      if (error) {
        return {
          success: false,
          message:
            error.message
        };
      }

      this.clearCache();

      return {
        success: true,
        data: inserted || []
      };

    } catch (error) {

      return {
        success: false,
        message:
          error.message
      };
    }
  },

  /* =========================================================
     EXPORT
  ========================================================= */

  async exportExcel(params = {}) {
    return this.getAttendance(params);
  },

  async exportPDF(params = {}) {
    return this.getAttendance(params);
  }
};


/* =========================================================
   GLOBAL API CHECK
   ========================================================= */

if (typeof window !== 'undefined') {
  window.API = API;
}

console.log(
  'Supabase API loaded successfully:',
  typeof window !== 'undefined' &&
  typeof window.API !== 'undefined'
);