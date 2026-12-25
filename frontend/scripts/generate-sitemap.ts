/**
 * Local/CI sitemap write (FastAPI ranks + seeds).
 * Production: prefer Python worker `tick_seo_sitemap` (includes DB activity merge).
 */
import { writeDailySitemapFile } from "../src/lib/seo/write-daily-sitemap";

writeDailySitemapFile({ force: true })
  .then((r) => {
    console.info("[seo]", r);
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
