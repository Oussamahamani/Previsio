import { BigQuery } from '@google-cloud/bigquery';
import { setupQueries } from './queries/setupQueries.js';

// --- Configuration ---
const GCLOUD_PROJECT_ID = "psychic-droplet-472117-r9";
// -------------------

const bigquery = new BigQuery({ projectId: GCLOUD_PROJECT_ID });

/**
 * A helper function to run a query and return the job statistics.
 */
async function runQuery(sql, logMessage) {
  console.log(logMessage);
  const [job] = await bigquery.createQueryJob({ query: sql });
  const [result] = await job.getQueryResults();
  console.log(`Query completed.`);
  return result;
}

/**
 * One-time setup for supply chain intelligence platform
 */
async function runSetup() {
  console.log("\n=============================================================================");
  console.log("🏗️  SUPPLY CHAIN INTELLIGENCE PLATFORM SETUP");
  console.log("=============================================================================\n");

  try {
    console.log("📊 STEP 1: Creating supplier database...");
    await runQuery(setupQueries.createSuppliersTable, "  Creating suppliers table with sample data...");

    console.log("\n📋 STEP 2: Creating supporting tables...");
    await runQuery(setupQueries.createRiskCountriesTable, "  Creating risk countries table...");
    await runQuery(setupQueries.createSupplierRiskImpactTable, "  Creating supplier risk impact table...");

    console.log("\n📈 STEP 3: Creating dashboard view...");
    await runQuery(setupQueries.createDashboardView, "  Creating supplier dashboard view...");

    console.log("\n=============================================================================");
    console.log("✅ SETUP COMPLETED SUCCESSFULLY!");
    console.log("=============================================================================");
    console.log("🎯 Your supply chain intelligence platform is ready!");
    console.log("📊 Sample suppliers and table structure created");
    console.log("🚀 Run 'node pipeline.js' to process risk data");
    console.log("🌐 Then start dashboard: 'cd ../supply-chain-dashboard && npm run dev'");
    console.log("=============================================================================\n");

  } catch (error) {
    console.error("\n=============================================================================");
    console.error("❌ SETUP FAILED");
    console.error("=============================================================================");
    console.error("Error details:", error.message);
    console.error("=============================================================================\n");
    throw error;
  }
}

// Run setup
runSetup().catch(console.error);

export { runSetup };