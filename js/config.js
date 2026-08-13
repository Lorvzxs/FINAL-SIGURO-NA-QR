/**
 * Municipal QR Attendance
 * Supabase Configuration
 */

const SUPABASE_URL =
  'https://xqtgrkqqpulqfqlfrmyq.supabase.co';

const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhxdGdya3FxcHVscWZxbGZybXlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NzUxMjgsImV4cCI6MjEwMjE1MTEyOH0.rAFNoSeSnTIYcMB13zQCNN2nz3K-9keFr_kTf1czbGw';

/*
 * Create Supabase client
 */
const supabaseClient =
  window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

const APP_CONFIG = {
  municipalityName:
    'Municipality of Asuncion, Davao del Norte',

  systemName:
    'Municipal QR Attendance Management System',

  sessionKey:
    'mqams_session',

  rememberKey:
    'mqams_remember',

  attendanceTable:
    'attendance',

  usersTable:
    'users',

  settingsTable:
    'settings'
};