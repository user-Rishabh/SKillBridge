/**
 * SkillBridge — Local-Only Optional Camera Self-View
 * Video never leaves the browser (never recorded, uploaded, stored, or analysed).
 */

(function () {
  let activeStream = null;

  async function hasCameraDevice() {
    try {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
        return false;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.some(d => d.kind === 'videoinput');
    } catch (_) {
      return false;
    }
  }

  async function startCamera(videoEl) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      throw new Error('Camera API is not available in this browser.');
    }

    stopCamera(videoEl);

    try {
      activeStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 360 }
        },
        audio: false
      });
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        throw new Error('Camera permission was denied. You can still continue without camera.');
      }
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        throw new Error('No camera was found on this device. Continuing without camera.');
      }
      throw new Error(err.message || 'Could not start camera.');
    }

    if (videoEl) {
      videoEl.srcObject = activeStream;
      try {
        await videoEl.play();
      } catch (_) {}
    }

    return activeStream;
  }

  function stopCamera(videoEl = null) {
    if (activeStream) {
      try {
        activeStream.getTracks().forEach(t => t.stop());
      } catch (_) {}
      activeStream = null;
    }
    if (videoEl) {
      try {
        videoEl.srcObject = null;
      } catch (_) {}
    }
  }

  window.InterviewCamera = {
    hasCameraDevice,
    startCamera,
    stopCamera
  };
})();
