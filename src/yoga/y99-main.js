/* y99-main.js – Einstiegspunkt der Yoga-App. Muss als letztes Modul geladen werden. */
document.addEventListener('DOMContentLoaded', function () {
  App.YUI.init();
  if (location.hash === '#selftest') App.YSelfTest.run();
  else if (location.hash === '#geom') App.YSelfTest.gallery();
  else if (location.hash === '#texts') {   // für tools/make-voice.py: alle Ansagen als JSON
    const pre = document.createElement('pre'); pre.id = 'voicetexts';
    pre.textContent = JSON.stringify(App.YVoice.texts()); document.body.appendChild(pre);
  }
});
