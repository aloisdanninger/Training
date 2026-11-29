/* y99-main.js – Einstiegspunkt der Yoga-App. Muss als letztes Modul geladen werden. */
document.addEventListener('DOMContentLoaded', function () {
  App.YUI.init();
  if (location.hash === '#selftest') App.YSelfTest.run();
  else if (/^#geom\d?$/.test(location.hash)) App.YSelfTest.gallery((+location.hash.slice(5) || 1) - 1);
  else if (location.hash === '#trans') App.YSelfTest.transitions();
  else if (location.hash === '#texts') {   // für tools/make-voice.py: alle Ansagen als JSON
    const pre = document.createElement('pre'); pre.id = 'voicetexts';
    pre.textContent = JSON.stringify(App.YVoice.texts()); document.body.appendChild(pre);
  }
});
