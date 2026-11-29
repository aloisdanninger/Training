/* y99-main.js – Einstiegspunkt der Yoga-App. Muss als letztes Modul geladen werden. */
document.addEventListener('DOMContentLoaded', function () {
  App.YUI.init();
  if (location.hash === '#selftest') App.YSelfTest.run();
  else if (location.hash === '#geom') App.YSelfTest.gallery();
});
