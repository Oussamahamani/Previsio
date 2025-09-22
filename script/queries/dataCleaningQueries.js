// =============================================================================
// DATA CLEANING QUERIES
// =============================================================================
// Modular SQL queries for cleaning and deduplicating detected risks

export const deduplicateRisksQuery = `
  CREATE OR REPLACE TABLE \`psychic-droplet-472117-r9.supply_chain_hackathon.deduplicated_risks\` AS
  WITH basic_dedup AS (
    -- Remove exact duplicates by GKGRECORDID + risk_type
    SELECT
      *,
      ROW_NUMBER() OVER (
        PARTITION BY GKGRECORDID, risk_type
        ORDER BY confidence_percentage DESC
      ) as rn
    FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.detected_risks\`
  ),
  relaxed_filtered AS (
    SELECT *
    FROM basic_dedup
    WHERE rn = 1
      AND confidence_percentage >= 55
      AND DocumentIdentifier NOT LIKE '%horoscope%'
      AND DocumentIdentifier NOT LIKE '%astrology%'
      AND DocumentIdentifier NOT LIKE '%zodiac%'
      AND DocumentIdentifier NOT LIKE '%entertainment%'
      AND DocumentIdentifier NOT LIKE '%gossip%'
  )
  SELECT * FROM relaxed_filtered
  ORDER BY confidence_percentage DESC
`;

export const finalCleanRisksQuery = `
  CREATE OR REPLACE TABLE \`psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks\` AS
  SELECT
    GKGRECORDID,
    DocumentIdentifier,
    V2Themes,
    V2Locations,
    risk_type,
    confidence_percentage,
    CASE
      WHEN confidence_percentage >= 70 THEN 'CRITICAL'
      WHEN confidence_percentage >= 60 THEN 'HIGH'
      WHEN confidence_percentage >= 55 THEN 'MEDIUM'
      ELSE 'LOW'
    END as final_risk_level,
    CONCAT('Supply chain risk detected: ', risk_type, ' with ',
           CAST(confidence_percentage AS STRING), '% confidence') as risk_summary
  FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.deduplicated_risks\`
  WHERE confidence_percentage >= 55
  ORDER BY confidence_percentage DESC
`;

export const dataQualityCheckQuery = `
  SELECT
    'DATA_CLEANING_SUMMARY' as report_section,
    CURRENT_TIMESTAMP() as processing_timestamp,
    (SELECT COUNT(*) FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.detected_risks\`) as original_risks,
    (SELECT COUNT(*) FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.deduplicated_risks\`) as deduplicated_risks,
    (SELECT COUNT(*) FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks\`) as final_clean_risks,
    (SELECT AVG(confidence_percentage) FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks\`) as avg_confidence
`;

// Export all queries as a single object for convenience
export const dataCleaningQueries = {
  deduplicateRisks: deduplicateRisksQuery,
  finalCleanRisks: finalCleanRisksQuery,
  dataQualityCheck: dataQualityCheckQuery
};