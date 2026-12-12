'use strict';
/* BB Rack – Steckverbindung für Instrumente im BB-M Mischpult.
   Ein Instrument, das im Mischpult (gleiche Seite/Herkunft) eingesteckt ist, nutzt dessen
   Audio-System: Klang geht direkt in den Mischpult-Kanal, Start/Stop/Tempo kommen vom Pult. */
(function () {
  const ch = +new URLSearchParams(location.search).get('ch') || 0;
  let host = null;
  try { if (ch && window.parent !== window && window.parent.BBRACK_HOST) host = window.parent.BBRACK_HOST; } catch (e) { host = null; }
  window.BBRack = { host, ch, hosted: !!host };
})();
