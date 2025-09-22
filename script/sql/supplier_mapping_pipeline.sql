-- =============================================================================
-- SUPPLIER MAPPING PIPELINE (RUN REGULARLY FOR UPDATES)
-- =============================================================================
-- This script updates risk mappings with new data and inserts/updates records
-- Run this file regularly to process new risks and update supplier assessments

-- STEP 1: Check if we have new geographic data in our cleaned risks
SELECT
  'New data check' as report,
  COUNT(*) as total_risks_in_source,
  COUNT(CASE WHEN V2Locations IS NOT NULL THEN 1 END) as risks_with_locations,
  COUNT(CASE WHEN V2Locations IS NOT NULL AND LENGTH(V2Locations) > 10 THEN 1 END) as risks_with_detailed_locations,
  -- Count new risks not yet processed
  COUNT(CASE WHEN NOT EXISTS (
    SELECT 1 FROM `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries` rc
    WHERE rc.GKGRECORDID = fcr.GKGRECORDID
  ) THEN 1 END) as new_risks_to_process
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks` fcr;

-- STEP 2: Insert new risk country mappings (only new records)
INSERT INTO `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries`
SELECT
  GKGRECORDID,
  risk_type,
  confidence_percentage,
  final_risk_level,
  risk_summary,
  DocumentIdentifier as source_url,
  -- Extract country from URL domain
  CASE
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.it/|\.it$') THEN 'Italy'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.de/|\.de$') THEN 'Germany'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.uk/|\.uk$|\.co\.uk/') THEN 'United Kingdom'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.fr/|\.fr$') THEN 'France'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.jp/|\.jp$') THEN 'Japan'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.kr/|\.kr$') THEN 'South Korea'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.cn/|\.cn$') THEN 'China'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.in/|\.in$') THEN 'India'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.sg/|\.sg$') THEN 'Singapore'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.vn/|\.vn$') THEN 'Vietnam'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.tw/|\.tw$') THEN 'Taiwan'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.br/|\.br$') THEN 'Brazil'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.com\.br/') THEN 'Brazil'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.com\.au/|\.au/') THEN 'Australia'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.ca/|\.ca$') THEN 'Canada'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.mx/|\.mx$') THEN 'Mexico'
    -- Try to extract from URL path or subdomain
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)italy|italia|milan|rome') THEN 'Italy'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)germany|deutschland|berlin|munich') THEN 'Germany'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)japan|tokyo|osaka') THEN 'Japan'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)china|beijing|shanghai') THEN 'China'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)korea|seoul') THEN 'South Korea'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)vietnam|saigon') THEN 'Vietnam'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)singapore') THEN 'Singapore'
    WHEN REGEXP_CONTAINS(DocumentIdentifier, r'(?i)taiwan|taipei') THEN 'Taiwan'
    ELSE 'Unknown'
  END as estimated_country
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks` fcr
WHERE final_risk_level IS NOT NULL
  -- Only insert new records that don't already exist
  AND NOT EXISTS (
    SELECT 1 FROM `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries` rc
    WHERE rc.GKGRECORDID = fcr.GKGRECORDID
  );

-- STEP 3: Update supplier risk impact analysis (replace with latest calculation)
CREATE OR REPLACE TABLE `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact` AS
WITH country_risk_summary AS (
  SELECT
    estimated_country,
    COUNT(*) as risk_count,
    MAX(confidence_percentage) as max_confidence,
    AVG(confidence_percentage) as avg_confidence,
    STRING_AGG(DISTINCT risk_type, ', ') as risk_types,
    STRING_AGG(risk_summary, '; ' LIMIT 3) as sample_summaries
  FROM `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries`
  WHERE estimated_country != 'Unknown'
  GROUP BY estimated_country
),
supplier_country_risks AS (
  SELECT
    s.supplier_id,
    s.supplier_name,
    s.category,
    s.industry,
    s.country,
    s.importance_level,
    s.annual_volume_usd,
    s.customers,
    COALESCE(r.risk_count, 0) as risk_count,
    r.max_confidence,
    r.avg_confidence,
    r.risk_types,
    r.sample_summaries
  FROM `psychic-droplet-472117-r9.supply_chain_hackathon.suppliers` s
  LEFT JOIN country_risk_summary r ON s.country = r.estimated_country
)
SELECT
  *,
  -- Calculate risk impact even for low-level risks
  CASE
    WHEN max_confidence IS NULL THEN 'NORMAL'
    WHEN max_confidence >= 58 AND importance_level = 'CRITICAL' THEN 'MONITOR_CLOSELY'
    WHEN max_confidence >= 55 AND importance_level IN ('CRITICAL', 'HIGH') THEN 'WATCH'
    WHEN risk_count >= 3 THEN 'WATCH'  -- Multiple risks in same country
    ELSE 'NORMAL'
  END as action_required,
  -- Calculate potential impact (conservative for low-level risks)
  CASE
    WHEN max_confidence >= 58 THEN annual_volume_usd * 0.05  -- 5% impact for higher confidence
    WHEN max_confidence >= 55 THEN annual_volume_usd * 0.02  -- 2% impact for medium confidence
    WHEN risk_count >= 3 THEN annual_volume_usd * 0.01      -- 1% impact for multiple risks
    ELSE 0
  END as potential_loss_usd
FROM supplier_country_risks
ORDER BY potential_loss_usd DESC;

-- STEP 4: Summary results for this update
SELECT
  'PIPELINE UPDATE SUMMARY' as report_section,
  CURRENT_TIMESTAMP() as update_timestamp,
  COUNT(*) as total_suppliers_checked,
  COUNT(CASE WHEN risk_count > 0 THEN 1 END) as suppliers_with_risks,
  SUM(potential_loss_usd) as total_potential_loss,
  COUNT(CASE WHEN action_required = 'MONITOR_CLOSELY' THEN 1 END) as monitor_closely_needed,
  COUNT(CASE WHEN action_required = 'WATCH' THEN 1 END) as watch_needed
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact`;

-- STEP 5: Show newly affected suppliers (for monitoring)
SELECT
  'NEW RISK ALERTS' as alert_type,
  supplier_name,
  country,
  action_required,
  risk_count,
  max_confidence,
  FORMAT('$%.1fM', potential_loss_usd / 1000000) as potential_loss_formatted,
  risk_types,
  SUBSTR(sample_summaries, 1, 150) as risk_preview
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact`
WHERE action_required IN ('MONITOR_CLOSELY', 'WATCH')
ORDER BY potential_loss_usd DESC
LIMIT 10;

-- STEP 6: Count new risk records processed
SELECT
  'PROCESSING METRICS' as metric_type,
  (SELECT COUNT(*) FROM `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries`) as total_risk_records,
  (SELECT COUNT(DISTINCT estimated_country) FROM `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries` WHERE estimated_country != 'Unknown') as countries_with_risks,
  (SELECT COUNT(*) FROM `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact` WHERE risk_count > 0) as suppliers_at_risk;