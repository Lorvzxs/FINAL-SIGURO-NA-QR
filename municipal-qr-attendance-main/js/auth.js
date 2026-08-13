/**
 * Municipal QR Attendance
 * Supabase Authentication
 */

const Auth = {

  async getSession() {
    try {
      const {
        data,
        error
      } = await supabaseClient.auth.getSession();
  
      if (error) {
        console.error('Session error:', error);
        return null;
      }
  
      console.log('CURRENT SUPABASE SESSION:', data.session);
  
      return data.session || null;
  
    } catch (error) {
      console.error(
        'Failed to get Supabase session:',
        error
      );
  
      return null;
    }
  },


  async getUser() {
    try {
      const {
        data: { user },
        error
      } = await supabaseClient.auth.getUser();

      if (error || !user) {
        return null;
      }

      return user;

    } catch (error) {
      console.error(
        'Failed to get Supabase user:',
        error
      );

      return null;
    }
  },


  async getProfile() {
    const user = await this.getUser();

    if (!user) return null;

    try {
      const {
        data,
        error
      } = await supabaseClient
        .from('users')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (error) {
        console.error('Profile error:', error);
        return null;
      }

      return data || {
        id: user.id,
        email: user.email,
        fullName:
          user.user_metadata?.fullName ||
          user.user_metadata?.full_name ||
          user.email,
        role:
          user.user_metadata?.role ||
          'User'
      };

    } catch (error) {
      console.error(
        'Failed to load user profile:',
        error
      );

      return null;
    }
  },


  async isAuthenticated() {
    return !!(await this.getSession());
  },


  async requireAuth() {
    const session = await this.getSession();

    if (!session) {
      window.location.href =
        this.getBasePath() + 'index.html';

      return false;
    }

    return true;
  },


  getBasePath() {
    const path =
      window.location.pathname;

    if (path.includes('/pages/')) {
      return path.substring(
        0,
        path.indexOf('/pages/') + 1
      );
    }

    const lastSlash =
      path.lastIndexOf('/');

    return lastSlash >= 0
      ? path.substring(0, lastSlash + 1)
      : '/';
  },


  async login(email, password, remember = false) {
    try {

      const {
        data,
        error
      } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        return {
          success: false,
          message: error.message
        };
      }

      if (!data?.session) {
        return {
          success: false,
          message:
            'Login failed. No active session was created.'
        };
      }

      if (remember) {
        localStorage.setItem(
          APP_CONFIG.rememberKey,
          'true'
        );
      } else {
        localStorage.removeItem(
          APP_CONFIG.rememberKey
        );
      }

      const profile =
        await this.getProfile();

      return {
        success: true,
        session: data.session,
        user: profile || {
          id: data.user.id,
          email: data.user.email,
          fullName:
            data.user.user_metadata?.fullName ||
            data.user.email,
          role:
            data.user.user_metadata?.role ||
            'User'
        }
      };

    } catch (error) {
      console.error(
        'Supabase authentication error:',
        error
      );

      return {
        success: false,
        message:
          error.message ||
          'Unable to authenticate.'
      };
    }
  },


  async logout() {
    try {
      await supabaseClient.auth.signOut();

    } catch (error) {
      console.error(
        'Supabase logout error:',
        error
      );

    } finally {

      localStorage.removeItem(
        APP_CONFIG.rememberKey
      );

      sessionStorage.removeItem(
        APP_CONFIG.sessionKey
      );

      localStorage.removeItem(
        APP_CONFIG.sessionKey
      );

      window.location.href =
        this.getBasePath() + 'index.html';
    }
  },


  async getCurrentUser() {
    return await this.getUser();
  },


  async getCurrentProfile() {
    return await this.getProfile();
  },


  onAuthStateChange(callback) {
    return supabaseClient.auth.onAuthStateChange(
      (event, session) => {

        if (typeof callback === 'function') {
          callback(event, session);
        }

      }
    );
  }

};


/*
 * Keep Supabase session synchronized
 */

supabaseClient.auth.onAuthStateChange(
  (event, session) => {

    if (session) {

      try {
        sessionStorage.setItem(
          APP_CONFIG.sessionKey,
          JSON.stringify({
            token: session.access_token,
            user: session.user
          })
        );

      } catch (error) {
        console.warn(
          'Unable to cache session:',
          error
        );
      }

    } else {

      sessionStorage.removeItem(
        APP_CONFIG.sessionKey
      );
    }
  }
);