// Avvio e metodo descritti in doc/qualita/revisione.md. Usa solo il server finto su localhost.
import { chromium } from "@playwright/test";
import { serverFinto, viaggioPieno } from "../e2e/finto.ts";

const porte = process.argv.slice(2);
if (!porte.length || porte.some(p => !/^\d{1,5}$/.test(p))) throw Error("Indica una o più porte locali");
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: "chrome" }),
  args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"],
});
try {
  for (const porta of porte) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: "it-IT", timezoneId: "Europe/Rome" });
    const finto = await serverFinto(page);
    finto.viaggio = viaggioPieno(90, 250, 1000) as never;
    await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
    await page.goto(`http://localhost:${porta}/trips/7/panoramica`);
    await page.waitForSelector(".tabs");
    await page.waitForTimeout(600);
    const misure = await page.evaluate(() => {
      const ms: Record<string, number[]> = {};
      for (let i = 0; i < 10; i++) {
        for (const [comando, nome] of [
          ["deck:1", "frecceHome"], ["deck:-1", "frecceHome"], ["go:book", "biglietti"],
          ["bookfilter:hotel", "hotel"], ["bookfilter:all", "tutti"], ["go:plan", "programma"],
          ["tomorrow", "giorno"], ["yesterday", "giorno"], ["go:home", "apriHome"],
        ]) {
          const selettore = (comando.startsWith("go:") ? ".tabs " : "") + '[data-do="' + comando + '"]';
          const pulsante = document.querySelector<HTMLElement>(selettore);
          if (!pulsante || pulsante.matches(":disabled")) throw Error(selettore);
          const prima = performance.now();
          pulsante.click();
          void document.body.offsetHeight;
          (ms[nome] ??= []).push(Math.round((performance.now() - prima) * 10) / 10);
        }
      }
      return ms;
    });
    console.log(JSON.stringify({ porta, misure }));
    await page.close();
  }
} finally {
  await browser.close();
}
