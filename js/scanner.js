/**
 * QR Scanner Page
 * Supabase-compatible version
 */

const Scanner = {
  html5QrCode: null,
  isScanning: false,
  processing: false,
  cameras: [],
  currentCameraIndex: 0,
  lastScanTime: 0,
  lastScannedCode: '',
  scanCooldown: 900,
  audioCtx: null,

  async init() {

    // Supabase Auth session check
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

    document
      .getElementById('start-scanner')
      ?.addEventListener(
        'click',
        () => this.startScanner()
      );

    document
      .getElementById('stop-scanner')
      ?.addEventListener(
        'click',
        () => this.stopScanner()
      );

    document
      .getElementById('switch-camera')
      ?.addEventListener(
        'click',
        () => this.switchCamera()
      );

    document
      .getElementById('manual-submit')
      ?.addEventListener(
        'click',
        () => this.handleManualEntry()
      );

    document
      .getElementById('manual-qr')
      ?.addEventListener(
        'keypress',
        (e) => {

          if (e.key === 'Enter') {
            this.handleManualEntry();
          }

        }
      );

    this.preloadAudio();

    await this.loadCameras();

    await this.startScanner();
  },


  preloadAudio() {

    const audio =
      document.getElementById(
        'success-sound'
      );

    if (audio) {
      audio.load();
    }
  },


  pickBestCameraIndex() {

    if (!this.cameras.length) {
      return 0;
    }

    const back =
      this.cameras.findIndex(
        (camera) =>
          /back|rear|environment/i.test(
            camera.label || ''
          )
      );

    return back >= 0 ? back : 0;
  },


  async loadCameras() {

    try {

      this.cameras =
        await Html5Qrcode.getCameras();

      this.currentCameraIndex =
        this.pickBestCameraIndex();

    } catch (error) {

      console.error(
        'Camera detection failed:',
        error
      );

      this.cameras = [];
    }
  },


  getScanConfig() {

    return {

      fps: 20,

      qrbox: (
        viewfinderWidth,
        viewfinderHeight
      ) => {

        const edge =
          Math.min(
            viewfinderWidth,
            viewfinderHeight
          );

        const size =
          Math.floor(edge * 0.72);

        return {
          width: size,
          height: size
        };
      },

      aspectRatio: 1,

      disableFlip: true,

      experimentalFeatures: {
        useBarCodeDetectorIfSupported: true
      }
    };
  },


  async startScanner() {

    if (this.isScanning) {
      return;
    }

    if (!this.cameras.length) {
      await this.loadCameras();
    }

    if (!this.cameras.length) {

      App.showToast(
        'No camera found. Use manual QR entry.',
        'warning'
      );

      return;
    }

    const readerEl =
      document.getElementById(
        'qr-reader'
      );

    if (!this.html5QrCode) {

      this.html5QrCode =
        new Html5Qrcode(
          'qr-reader',
          {
            verbose: false
          }
        );
    }

    const camera =
      this.cameras[
        this.currentCameraIndex
      ];

    if (!camera) {
      return;
    }

    try {

      await this.html5QrCode.start(

        camera.id,

        this.getScanConfig(),

        (decodedText) =>
          this.onScanSuccess(
            decodedText
          ),

        () => {}

      );

      this.isScanning = true;

      readerEl?.classList.add(
        'scanner-active'
      );

      const startButton =
        document.getElementById(
          'start-scanner'
        );

      const stopButton =
        document.getElementById(
          'stop-scanner'
        );

      const switchButton =
        document.getElementById(
          'switch-camera'
        );

      if (startButton) {
        startButton.disabled = true;
      }

      if (stopButton) {
        stopButton.disabled = false;
      }

      if (switchButton) {

        switchButton.disabled =
          this.cameras.length < 2;
      }

    } catch (error) {

      console.error(
        'Camera start error:',
        error
      );

      App.showToast(
        'Camera error: ' +
        error.message,
        'error'
      );
    }
  },


  async stopScanner() {

    if (
      !this.html5QrCode ||
      !this.isScanning
    ) {
      return;
    }

    try {

      await this.html5QrCode.stop();

      this.html5QrCode.clear();

    } catch (error) {

      console.warn(
        'Scanner stop warning:',
        error
      );
    }

    this.isScanning = false;

    document
      .getElementById('qr-reader')
      ?.classList.remove(
        'scanner-active'
      );

    const startButton =
      document.getElementById(
        'start-scanner'
      );

    const stopButton =
      document.getElementById(
        'stop-scanner'
      );

    const switchButton =
      document.getElementById(
        'switch-camera'
      );

    if (startButton) {
      startButton.disabled = false;
    }

    if (stopButton) {
      stopButton.disabled = true;
    }

    if (switchButton) {
      switchButton.disabled = true;
    }
  },


  async switchCamera() {

    if (this.cameras.length < 2) {
      return;
    }

    this.currentCameraIndex =
      (
        this.currentCameraIndex + 1
      ) % this.cameras.length;

    await this.stopScanner();

    await this.startScanner();
  },


  async onScanSuccess(qrData) {

    if (this.processing) {
      return;
    }

    const code =
      String(qrData || '').trim();

    if (!code) {
      return;
    }

    const now =
      Date.now();

    if (
      code === this.lastScannedCode &&
      now - this.lastScanTime <
        this.scanCooldown
    ) {
      return;
    }

    this.lastScanTime = now;

    this.lastScannedCode = code;

    await this.processScan(code);
  },


  async handleManualEntry() {

    const input =
      document.getElementById(
        'manual-qr'
      );

    const qrData =
      input?.value.trim();

    if (!qrData) {

      App.showToast(
        'Please enter QR code data.',
        'warning'
      );

      return;
    }

    await this.processScan(qrData);

    if (input) {
      input.value = '';
    }
  },


  setScanBusy(busy) {

    this.processing = busy;

    const btn =
      document.getElementById(
        'manual-submit'
      );

    const reader =
      document.getElementById(
        'qr-reader'
      );

    if (btn) {
      btn.disabled = busy;
    }

    if (reader) {

      reader.classList.toggle(
        'scanner-processing',
        busy
      );
    }
  },


  async processScan(qrData) {

    if (this.processing) {
      return;
    }

    const scanType =
      document.getElementById(
        'scan-type'
      )?.value;

    if (!scanType) {

      App.showToast(
        'Please select the scan type.',
        'warning'
      );

      return;
    }

    this.setScanBusy(true);

    try {

      const result =
        await API.saveAttendance(
          qrData,
          scanType
        );

      if (result.success) {

        this.showResult(
          result.data,
          scanType
        );

        App.playSuccessSound();

        App.showToast(
          'Attendance recorded!',
          'success'
        );

        API.clearCache(
          'dashboard_' +
          App.formatDate()
        );

      } else {

        App.showToast(
          result.message ||
            'Failed to record attendance.',
          'error'
        );

        this.lastScannedCode = '';
      }

    } catch (error) {

      console.error(
        'Attendance processing error:',
        error
      );

      App.showToast(
        error.message ||
          'Failed to record attendance.',
        'error'
      );

      this.lastScannedCode = '';

    } finally {

      this.setScanBusy(false);
    }
  },


  showResult(data, scanType) {

    const card =
      document.getElementById(
        'scan-result'
      );

    if (!card) {
      return;
    }

    /*
     * Support both Supabase snake_case
     * and existing frontend camelCase.
     */

    const fullName =
      data?.full_name ||
      data?.fullName ||
      '—';

    const office =
      data?.office ||
      '—';

    const date =
      data?.date ||
      App.formatDate();

    const time =
      this.getScanTime(
        data,
        scanType
      );

    const status =
      data?.status ||
      'PRESENT';


    document.getElementById(
      'result-name'
    ).textContent =
      fullName;


    document.getElementById(
      'result-office'
    ).textContent =
      office;


    document.getElementById(
      'result-date'
    ).textContent =
      date;


    document.getElementById(
      'result-time'
    ).textContent =
      time;


    document.getElementById(
      'result-type'
    ).textContent =
      scanType;


    document.getElementById(
      'result-status'
    ).innerHTML =
      App.getStatusBadge(
        status
      );


    card.classList.add('show');
  },


  getScanTime(data, scanType) {

    if (
      scanType === 'AM IN' &&
      data?.am_in
    ) {
      return data.am_in;
    }

    if (
      scanType === 'AM OUT' &&
      data?.am_out
    ) {
      return data.am_out;
    }

    if (
      scanType === 'PM IN' &&
      data?.pm_in
    ) {
      return data.pm_in;
    }

    if (
      scanType === 'PM OUT' &&
      data?.pm_out
    ) {
      return data.pm_out;
    }

    return App.formatTime();
  }
};


document.addEventListener(
  'DOMContentLoaded',
  () => Scanner.init()
);