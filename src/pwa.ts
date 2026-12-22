/** Instal·lació al mòbil (PWA): registre del service worker i botó d'instal·lar. */
interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: InstallPrompt | null = null;
let notify = () => {};

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isMobile = isIOS || /Android/.test(ua);
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** S'ofereix instal·lar als mòbils (amb instruccions, si cal) i allà on el navegador ho permet amb un clic. */
export const canInstall = () => !installed() && (isMobile || deferred !== null);
export const onInstallChange = (fn: () => void) => { notify = fn; };

/** Obre el diàleg del navegador. Retorna false si no n'hi ha i s'han d'ensenyar les instruccions. */
export async function install(): Promise<boolean> {
  if (!deferred) return false;
  const d = deferred;
  deferred = null;
  await d.prompt();
  await d.userChoice;
  notify();
  return true;
}

export const installHelp = () => (isIOS
  ? `<ol class="steps"><li>Obre aquesta pàgina amb el <b>Safari</b> (no des de dins de WhatsApp o Instagram).</li>
     <li>Toca <b>Comparteix</b> (el quadrat amb la fletxa amunt).</li>
     <li>Tria <b>Afegeix a la pantalla d’inici</b> i confirma-ho.</li></ol>`
  : `<ol class="steps"><li>Obre aquesta pàgina amb el <b>Chrome</b> (no des de dins de WhatsApp o Instagram).</li>
     <li>Toca el menú <b>⋮</b>, a dalt a la dreta.</li>
     <li>Tria <b>Afegeix a la pantalla d’inici</b> o <b>Instal·la l’aplicació</b>.</li></ol>`);

window.addEventListener('beforeinstallprompt', (ev) => {
  ev.preventDefault();
  deferred = ev as InstallPrompt;
  notify();
});
window.addEventListener('appinstalled', () => { deferred = null; notify(); });

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Sense mode fora de línia:', e)); });
}
