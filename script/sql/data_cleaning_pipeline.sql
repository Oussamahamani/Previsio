-- =============================================================================
-- DATA CLEANING PIPELINE FOR SUPPLY CHAIN RISK DETECTION
-- =============================================================================
-- This script cleans and deduplicates the detected risks using AI and SQL filtering

-- STEP 1: Relaxed deduplication and noise removal (UPDATED - WORKING VERSION)
CREATE OR REPLACE TABLE `psychic-droplet-472117-r9.supply_chain_hackathon.deduplicated_risks` AS
WITH basic_dedup AS (
  -- Remove exact duplicates by GKGRECORDID + risk_type
  SELECT
    *,
    ROW_NUMBER() OVER (
      PARTITION BY GKGRECORDID, risk_type
      ORDER BY confidence_percentage DESC
    ) as rn
  FROM `psychic-droplet-472117-r9.supply_chain_hackathon.detected_risks`
),
relaxed_filtered AS (
  SELECT *
  FROM basic_dedup
  WHERE rn = 1
    AND confidence_percentage >= 55  -- Lower threshold (matches your original pipeline)
    -- Only remove obvious noise (less restrictive)
    AND NOT REGEXP_CONTAINS(DocumentIdentifier, r'(?i)horoscop|signo|momento-de-ouro')
    -- Remove only the most obvious noise themes
    AND NOT REGEXP_CONTAINS(V2Themes, r'CRISISLEX_T11_UPDATESSYMPATHY')
    -- Removed strict theme requirements - let the data speak for itself
),
balanced_sample AS (
  -- Limit each risk type to prevent transportation_disruption dominance
  SELECT *,
    ROW_NUMBER() OVER (
      PARTITION BY risk_type
      ORDER BY confidence_percentage DESC
    ) as risk_rank
  FROM relaxed_filtered
)
SELECT *
FROM balanced_sample
WHERE risk_rank <= 10  -- Increased from 8 to 10 for more diverse results
ORDER BY confidence_percentage DESC;

-- STEP 2: AI-powered quality assessment
CREATE OR REPLACE TABLE `psychic-droplet-472117-r9.supply_chain_hackathon.ai_assessed_risks` AS
SELECT
  risks.*,
  ai_analysis.ml_generate_text_result as ai_assessment,
  -- Extract AI decision from JSON response
  CASE
    WHEN CONTAINS_SUBSTR(UPPER(JSON_EXTRACT_SCALAR(ai_analysis.ml_generate_text_result, '$.candidates[0].content.parts[0].text')), 'KEEP') THEN 'HIGH_QUALITY'
    WHEN CONTAINS_SUBSTR(UPPER(JSON_EXTRACT_SCALAR(ai_analysis.ml_generate_text_result, '$.candidates[0].content.parts[0].text')), 'MAYBE') THEN 'MEDIUM_QUALITY'
    WHEN CONTAINS_SUBSTR(UPPER(JSON_EXTRACT_SCALAR(ai_analysis.ml_generate_text_result, '$.candidates[0].content.parts[0].text')), 'REJECT') THEN 'REJECT'
    ELSE 'UNCLEAR'
  END as ai_quality_score
FROM
  `psychic-droplet-472117-r9.supply_chain_hackathon.deduplicated_risks` risks
JOIN
  ML.GENERATE_TEXT(
    MODEL `psychic-droplet-472117-r9.supply_chain_hackathon.gemini_model`,
    (
      SELECT
        GKGRECORDID,
        CONCAT(
          'Analyze if this news represents a real supply chain risk that could disrupt manufacturing, shipping, or logistics. ',
          'Respond with exactly one word: KEEP (real supply chain impact), MAYBE (unclear/minor impact), or REJECT (irrelevant/false positive). ',
          'URL domain: ', REGEXP_EXTRACT(DocumentIdentifier, r'https?://([^/]+)'), ' ',
          'Key themes: ',
          REGEXP_REPLACE(
            REGEXP_REPLACE(V2Themes, r'[,;][0-9]+', ''),
            r'(CYBER_ATTACK|STRIKE|SHORTAGE|INDUSTRIAL_ACCIDENT|NATURAL_DISASTER_[A-Z]+|MARITIME_INCIDENT|POWER_OUTAGE)',
            r'[\1]'
          ),
          ' Risk type: ', risk_type,
          ' Confidence: ', CAST(confidence_percentage AS STRING), '%'
        ) AS prompt
      FROM `psychic-droplet-472117-r9.supply_chain_hackathon.deduplicated_risks`
      ORDER BY confidence_percentage DESC
      LIMIT 40  -- Process top 40 to stay within budget
    ),
    STRUCT(
      0.1 AS temperature,        -- Low creativity for consistent decisions
      10 AS max_output_tokens    -- Very short responses
    )
  ) AS ai_analysis
ON risks.GKGRECORDID = ai_analysis.GKGRECORDID;

-- STEP 3: Generate AI summaries for approved risks
CREATE OR REPLACE TABLE `psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks` AS
SELECT
  assessed.*,
  JSON_EXTRACT_SCALAR(summaries.ml_generate_text_result, '$.candidates[0].content.parts[0].text') AS risk_summary,
  -- Extract key information for dashboard
  REGEXP_EXTRACT(DocumentIdentifier, r'https?://([^/]+)') as source_domain,
  CASE
    WHEN confidence_percentage >= 70 AND ai_quality_score = 'HIGH_QUALITY' THEN 'CRITICAL'
    WHEN confidence_percentage >= 65 AND ai_quality_score IN ('HIGH_QUALITY', 'MEDIUM_QUALITY') THEN 'HIGH'
    WHEN confidence_percentage >= 60 THEN 'MEDIUM'
    ELSE 'LOW'
  END as final_risk_level
FROM
  `psychic-droplet-472117-r9.supply_chain_hackathon.ai_assessed_risks` assessed
JOIN
  ML.GENERATE_TEXT(
    MODEL `psychic-droplet-472117-r9.supply_chain_hackathon.gemini_model`,
    (
      SELECT
        GKGRECORDID,
        CONCAT(
          'Create a concise business summary of this supply chain risk in one sentence. ',
          'Format: "[Risk type] detected: [brief description of the disruption and potential impact]" ',
          'Risk type: ', risk_type, ' ',
          'Confidence: ', CAST(confidence_percentage AS STRING), '% ',
          'Source: ', REGEXP_EXTRACT(DocumentIdentifier, r'https?://([^/]+)'), ' ',
          'Key themes: ', SUBSTR(
            REGEXP_REPLACE(V2Themes, r'[,;][0-9]+', ''),
            1, 150
          )
        ) AS prompt
      FROM `psychic-droplet-472117-r9.supply_chain_hackathon.ai_assessed_risks`
      WHERE ai_quality_score IN ('HIGH_QUALITY', 'MEDIUM_QUALITY')
      ORDER BY confidence_percentage DESC
    ),
    STRUCT(
      0.3 AS temperature,        -- Slightly more creative for summaries
      60 AS max_output_tokens    -- Longer for readable summaries
    )
  ) AS summaries
ON assessed.GKGRECORDID = summaries.GKGRECORDID
WHERE assessed.ai_quality_score IN ('HIGH_QUALITY', 'MEDIUM_QUALITY')
ORDER BY confidence_percentage DESC;

-- STEP 4: Create final dashboard-ready view
CREATE OR REPLACE VIEW `psychic-droplet-472117-r9.supply_chain_hackathon.dashboard_risks` AS
SELECT
  GKGRECORDID,
  risk_type,
  final_risk_level,
  confidence_percentage,
  severity_score,
  risk_summary,
  source_domain,
  DocumentIdentifier as source_url,
  ai_quality_score,
  -- Extract meaningful themes for filtering
  ARRAY(
    SELECT theme
    FROM UNNEST(REGEXP_EXTRACT_ALL(V2Themes, r'(CYBER_ATTACK|STRIKE|SHORTAGE|INDUSTRIAL_ACCIDENT|NATURAL_DISASTER_[A-Z]+|MARITIME_INCIDENT|POWER_OUTAGE|EVACUATION)')) AS theme
  ) as key_themes,
  -- Create geographic indicator (even if V2Locations is null, extract from URL or themes)
  COALESCE(
    V2Locations,
    CASE
      WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.br/') THEN 'Brazil'
      WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.it/') THEN 'Italy'
      WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.uk/') THEN 'United Kingdom'
      WHEN REGEXP_CONTAINS(DocumentIdentifier, r'\.com\.au/') THEN 'Australia'
      ELSE 'Unknown'
    END
  ) as location_indicator
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks`
ORDER BY
  CASE final_risk_level
    WHEN 'CRITICAL' THEN 1
    WHEN 'HIGH' THEN 2
    WHEN 'MEDIUM' THEN 3
    ELSE 4
  END,
  confidence_percentage DESC;

-- STEP 5: Summary statistics
SELECT
  'CLEANING SUMMARY' as report_type,
  COUNT(*) as total_clean_risks,
  COUNT(DISTINCT risk_type) as unique_risk_types,
  COUNT(DISTINCT source_domain) as unique_sources,
  ROUND(AVG(confidence_percentage), 1) as avg_confidence,
  COUNT(CASE WHEN final_risk_level = 'CRITICAL' THEN 1 END) as critical_risks,
  COUNT(CASE WHEN final_risk_level = 'HIGH' THEN 1 END) as high_risks,
  COUNT(CASE WHEN final_risk_level = 'MEDIUM' THEN 1 END) as medium_risks
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.dashboard_risks`

UNION ALL

SELECT
  'RISK TYPE DISTRIBUTION' as report_type,
  NULL as total_clean_risks,
  NULL as unique_risk_types,
  NULL as unique_sources,
  NULL as avg_confidence,
  NULL as critical_risks,
  NULL as high_risks,
  NULL as medium_risks

UNION ALL

SELECT
  risk_type as report_type,
  COUNT(*) as total_clean_risks,
  NULL as unique_risk_types,
  NULL as unique_sources,
  ROUND(AVG(confidence_percentage), 1) as avg_confidence,
  NULL as critical_risks,
  NULL as high_risks,
  NULL as medium_risks
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.dashboard_risks`
GROUP BY risk_type
ORDER BY report_type;

-- STEP 6: Final clean results for demo
SELECT
  final_risk_level,
  risk_type,
  confidence_percentage,
  risk_summary,
  source_domain,
  key_themes
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.dashboard_risks`
WHERE final_risk_level IN ('CRITICAL', 'HIGH')
ORDER BY
  CASE final_risk_level WHEN 'CRITICAL' THEN 1 ELSE 2 END,
  confidence_percentage DESC
LIMIT 20;