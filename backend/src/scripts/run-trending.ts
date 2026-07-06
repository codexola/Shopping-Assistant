import { runTrendingScrape } from "../scrapers/trendingScraper";
import { pool } from "../db/pool";

runTrendingScrape()
  .then((count) => {
    console.log(`Trending scrape finished: ${count} products`);
    return pool.end();
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
