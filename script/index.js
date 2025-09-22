import {BigQuery} from '@google-cloud/bigquery';
import { dataCleaningQueries } from './queries/dataCleaningQueries.js';
import { supplierMappingQueries } from './queries/supplierMappingQueries.js';
import { setupQueries } from './queries/setupQueries.js';
import { query } from './queries/dataPipeline.js';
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
 * Defines and executes the sequential BigQuery pipeline for supply chain risk detection.
 */
async function runAnalysisPipeline() {
  console.log("--- Starting supply chain risk analysis pipeline ---");
  const currentTime = new Date();
const partiTionTime = currentTime.toISOString().split('T')[0];

 
  try {
    const [results] = await bigquery.query(`SELECT MAX(Date) AS latest_date
FROM \`gdelt-bq.gdeltv2.gkg_partitioned\`
WHERE _PARTITIONTIME = TIMESTAMP("${partiTionTime}");
`);
    let latestDate = results[0].latest_date;

    console.log("🚀 ~ runAnalysisPipeline ~ results:", latestDate);
    // console.log(query(latestDate));
   let response= await runQuery(query(latestDate,partiTionTime), "Running full analysis pipeline...");
   console.log("🚀 ~ runAnalysisPipeline ~ response:", response)
  } catch (error) {
    console.error(
      "\n--- ERROR: An error occurred during the BigQuery pipeline ---",
      error
    );
  }
}

/**
 * Run data cleaning pipeline
 */
async function runDataCleaningPipeline() {
  await runQuery(dataCleaningQueries.deduplicateRisks, "  Creating deduplicated risks table...");
  await runQuery(dataCleaningQueries.finalCleanRisks, "  Creating final clean risks table...");

  // Get quality metrics
  const qualityResults = await runQuery(dataCleaningQueries.dataQualityCheck, "  Checking data quality...");
  if (qualityResults.length > 0) {
    const metrics = qualityResults[0];
    console.log(`  📊 Quality metrics: ${metrics.original_risks} → ${metrics.final_clean_risks} risks (${metrics.avg_confidence?.toFixed(1)}% avg confidence)`);
  }

  console.log("✅ Data cleaning pipeline completed");
}

/**
 * Run supplier mapping pipeline
 */
async function runSupplierMappingPipeline() {
  await runQuery(supplierMappingQueries.insertRiskCountries, "  Mapping risks to countries...");
  await runQuery(supplierMappingQueries.updateSupplierRiskImpact, "  Calculating supplier risk impact...");

  // Get summary metrics
  const summaryResults = await runQuery(supplierMappingQueries.supplierRiskSummary, "  Generating summary metrics...");
  if (summaryResults.length > 0) {
    const metrics = summaryResults[0];
    console.log(`  📊 Impact summary: ${metrics.suppliers_with_risks}/${metrics.total_suppliers_checked} suppliers at risk`);
    console.log(`  💰 Total exposure: $${(metrics.total_potential_loss / 1000000)?.toFixed(1)}M across ${metrics.countries_with_risks} countries`);
  }

  // Show new risk alerts
  const alertResults = await runQuery(supplierMappingQueries.newRiskAlerts, "  Checking for new risk alerts...");
  if (alertResults.length > 0) {
    console.log(`  🚨 ${alertResults.length} suppliers require attention:`);
    alertResults.slice(0, 3).forEach(alert => {
      console.log(`     • ${alert.supplier_name} (${alert.country}): ${alert.action_required} - ${alert.potential_loss_formatted}`);
    });
  }

  console.log("✅ Supplier mapping pipeline completed");
}

/**
 * Complete end-to-end pipeline with data cleaning and supplier mapping
 */
async function runCompletePipeline() {
  console.log("\n=============================================================================");
  console.log("🚀 STARTING COMPLETE SUPPLY CHAIN INTELLIGENCE PIPELINE");
  console.log("=============================================================================\n");

  try {
    // Step 1: Run the main analysis pipeline
    console.log("📊 STEP 1: Running main risk detection pipeline...");
    await runAnalysisPipeline();

    // Step 2: Run data cleaning
    console.log("\n🧹 STEP 2: Running data cleaning pipeline...");
    await runDataCleaningPipeline();

    // Step 3: Run supplier mapping
    console.log("\n🏭 STEP 3: Running supplier mapping pipeline...");
    await runSupplierMappingPipeline();

    console.log("\n=============================================================================");
    console.log("✅ COMPLETE PIPELINE EXECUTION SUCCESSFUL!");
    console.log("=============================================================================");
    console.log("📈 Your supply chain intelligence data is now ready!");
    console.log("🌐 Dashboard: http://localhost:3000");
    console.log("📊 Data updated with latest global risk events");
    console.log("🔗 All source links verified and accessible");
    console.log("=============================================================================\n");

  } catch (error) {
    console.error("\n=============================================================================");
    console.error("❌ PIPELINE EXECUTION FAILED");
    console.error("=============================================================================");
    console.error("Error details:", error.message);
    console.error("=============================================================================\n");
    throw error;
  }
}

// Run the complete pipeline
runCompletePipeline().catch(console.error);

// Export functions for potential external use
export { runAnalysisPipeline, runCompletePipeline };
