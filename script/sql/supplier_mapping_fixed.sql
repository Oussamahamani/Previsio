-- =============================================================================
-- SUPPLIER MAPPING (FIXED GEOGRAPHIC PARSING)
-- =============================================================================
-- This script creates supplier database and maps risks to supplier locations

-- STEP 1: Create sample supplier database for demo
CREATE OR REPLACE TABLE `psychic-droplet-472117-r9.supply_chain_hackathon.suppliers` AS
SELECT * FROM UNNEST([
  -- Semiconductor Suppliers
  STRUCT(
    'SUP001' as supplier_id,
    'VietTech Semiconductors' as supplier_name,
    'Semiconductors' as category,
    'Technology' as industry,
    'Ho Chi Minh City' as city,
    'Vietnam' as country,
    'VM' as country_code,
    ST_GEOGPOINT(106.6297, 10.8231) as location,
    ['AutoCorp', 'TechGlobal', 'ElectroMax'] as customers,
    'CRITICAL' as importance_level,
    8500000 as annual_volume_usd,
    'Microprocessors, Memory chips, Power semiconductors' as products
  ),
  STRUCT(
    'SUP002' as supplier_id,
    'TaiwanChips Manufacturing' as supplier_name,
    'Semiconductors' as category,
    'Technology' as industry,
    'Taipei' as city,
    'Taiwan' as country,
    'TW' as country_code,
    ST_GEOGPOINT(121.5654, 25.0330) as location,
    ['AutoCorp', 'SmartDevices'] as customers,
    'HIGH' as importance_level,
    6200000 as annual_volume_usd,
    'Automotive chips, IoT processors' as products
  ),

  -- Automotive Suppliers
  STRUCT(
    'SUP003' as supplier_id,
    'German Motors Components' as supplier_name,
    'Automotive Parts' as category,
    'Automotive' as industry,
    'Stuttgart' as city,
    'Germany' as country,
    'GM' as country_code,
    ST_GEOGPOINT(9.1800, 48.7800) as location,
    ['AutoCorp', 'EuroCars', 'GlobalAuto'] as customers,
    'CRITICAL' as importance_level,
    12500000 as annual_volume_usd,
    'Engine components, Transmission systems, Brake systems' as products
  ),
  STRUCT(
    'SUP004' as supplier_id,
    'Milano Precision Parts' as supplier_name,
    'Automotive Parts' as category,
    'Automotive' as industry,
    'Milan' as city,
    'Italy' as country,
    'IT' as country_code,
    ST_GEOGPOINT(9.1900, 45.4642) as location,
    ['EuroCars', 'LuxuryAutos'] as customers,
    'HIGH' as importance_level,
    4800000 as annual_volume_usd,
    'Interior components, Dashboard systems' as products
  ),

  -- Manufacturing & Raw Materials
  STRUCT(
    'SUP005' as supplier_id,
    'Shanghai Steel Works' as supplier_name,
    'Raw Materials' as category,
    'Manufacturing' as industry,
    'Shanghai' as city,
    'China' as country,
    'CH' as country_code,
    ST_GEOGPOINT(121.4737, 31.2304) as location,
    ['AutoCorp', 'GlobalAuto', 'HeavyIndustries'] as customers,
    'CRITICAL' as importance_level,
    15200000 as annual_volume_usd,
    'Steel sheets, Aluminum alloys, Titanium components' as products
  ),
  STRUCT(
    'SUP006' as supplier_id,
    'UK Logistics Hub' as supplier_name,
    'Logistics & Distribution' as category,
    'Logistics' as industry,
    'Manchester' as city,
    'United Kingdom' as country,
    'UK' as country_code,
    ST_GEOGPOINT(-2.2426, 53.4808) as location,
    ['EuroTech', 'GlobalSupply'] as customers,
    'HIGH' as importance_level,
    3600000 as annual_volume_usd,
    'Warehousing, Distribution, Last-mile delivery' as products
  ),

  -- Energy & Infrastructure
  STRUCT(
    'SUP007' as supplier_id,
    'Tokyo Energy Systems' as supplier_name,
    'Energy & Power' as category,
    'Energy' as industry,
    'Tokyo' as city,
    'Japan' as country,
    'JA' as country_code,
    ST_GEOGPOINT(139.6917, 35.6895) as location,
    ['TechCorp', 'PowerSystems'] as customers,
    'CRITICAL' as importance_level,
    9800000 as annual_volume_usd,
    'Power generators, Battery systems, Solar panels' as products
  ),
  STRUCT(
    'SUP008' as supplier_id,
    'Mumbai Port Services' as supplier_name,
    'Shipping & Ports' as category,
    'Logistics' as industry,
    'Mumbai' as city,
    'India' as country,
    'IN' as country_code,
    ST_GEOGPOINT(72.8777, 19.0760) as location,
    ['GlobalTrade', 'AsiaLink'] as customers,
    'HIGH' as importance_level,
    5400000 as annual_volume_usd,
    'Container handling, Cargo services, Port operations' as products
  ),

  -- Electronics & Consumer Goods
  STRUCT(
    'SUP009' as supplier_id,
    'Seoul Electronics Assembly' as supplier_name,
    'Electronics' as category,
    'Technology' as industry,
    'Seoul' as city,
    'South Korea' as country,
    'KS' as country_code,
    ST_GEOGPOINT(126.9780, 37.5665) as location,
    ['TechGlobal', 'ConsumerTech'] as customers,
    'HIGH' as importance_level,
    7100000 as annual_volume_usd,
    'Consumer electronics, Mobile devices, Smart appliances' as products
  ),
  STRUCT(
    'SUP010' as supplier_id,
    'Singapore Tech Hub' as supplier_name,
    'Technology Services' as category,
    'Technology' as industry,
    'Singapore' as city,
    'Singapore' as country,
    'SG' as country_code,
    ST_GEOGPOINT(103.8198, 1.3521) as location,
    ['TechCorp', 'DataSystems'] as customers,
    'MEDIUM' as importance_level,
    2900000 as annual_volume_usd,
    'Cloud services, Data centers, Software development' as products
  )
]);

-- STEP 2: Check if we have geographic data in our cleaned risks first
SELECT
  'Geographic data check' as report,
  COUNT(*) as total_risks,
  COUNT(CASE WHEN V2Locations IS NOT NULL THEN 1 END) as risks_with_locations,
  COUNT(CASE WHEN V2Locations IS NOT NULL AND LENGTH(V2Locations) > 10 THEN 1 END) as risks_with_detailed_locations
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks`;

-- STEP 3: Create a simple country-based mapping (backup approach)
-- Since GDELT location parsing might be complex, let's use URL-based country detection
CREATE OR REPLACE TABLE `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries` AS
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
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.final_clean_risks`
WHERE final_risk_level IS NOT NULL;

-- STEP 4: Map risks to suppliers by country (simplified approach)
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
    r.risk_count,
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

-- STEP 5: Create dashboard view
CREATE OR REPLACE VIEW `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_dashboard` AS
SELECT
  supplier_id,
  supplier_name,
  category,
  industry,
  country,
  importance_level,
  action_required,
  risk_count,
  max_confidence,
  risk_types,
  sample_summaries as top_risk_summary,
  potential_loss_usd,
  FORMAT('$%.1fM', potential_loss_usd / 1000000) as potential_loss_formatted,
  customers
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact`
WHERE action_required != 'NORMAL' OR risk_count > 0
ORDER BY
  CASE action_required
    WHEN 'MONITOR_CLOSELY' THEN 1
    WHEN 'WATCH' THEN 2
    ELSE 3
  END,
  potential_loss_usd DESC;

-- STEP 6: Summary results
SELECT
  'SUPPLIER MAPPING SUMMARY' as report_section,
  COUNT(*) as total_suppliers_checked,
  COUNT(CASE WHEN risk_count > 0 THEN 1 END) as suppliers_with_risks,
  SUM(potential_loss_usd) as total_potential_loss,
  COUNT(CASE WHEN action_required = 'MONITOR_CLOSELY' THEN 1 END) as monitor_closely_needed,
  COUNT(CASE WHEN action_required = 'WATCH' THEN 1 END) as watch_needed
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact`;

-- STEP 7: Top affected suppliers for demo (with links and risk levels)
SELECT
  supplier_name,
  country,
  action_required,
  risk_count,
  max_confidence,
  potential_loss_formatted,
  risk_types,
  SUBSTR(top_risk_summary, 1, 150) as risk_preview
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_dashboard`
ORDER BY potential_loss_usd DESC
LIMIT 10;

-- STEP 8: Detailed risk breakdown with source links
SELECT
  r.estimated_country as country,
  r.risk_type,
  r.confidence_percentage,
  r.final_risk_level,
  r.risk_summary,
  r.source_url as news_source_link,
  s.supplier_name as affected_supplier,
  s.category as supplier_category,
  s.importance_level as supplier_importance
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries` r
LEFT JOIN `psychic-droplet-472117-r9.supply_chain_hackathon.suppliers` s
  ON r.estimated_country = s.country
WHERE r.estimated_country != 'Unknown'
  AND s.supplier_name IS NOT NULL
ORDER BY r.confidence_percentage DESC, s.importance_level
LIMIT 20;

-- STEP 9: Summary table for presentation (demo-ready format)
SELECT
  CONCAT('🏭 ', s.supplier_name) as supplier,
  CONCAT('📍 ', s.country) as location,
  CONCAT('⚠️ ', s.action_required) as alert_level,
  CONCAT('💰 ', s.potential_loss_formatted) as potential_impact,
  s.risk_types as risk_categories,
  r.news_source_link,
  r.final_risk_level as source_risk_level,
  r.risk_summary as latest_risk_event
FROM `psychic-droplet-472117-r9.supply_chain_hackathon.supplier_dashboard` s
LEFT JOIN (
  SELECT
    estimated_country,
    source_url as news_source_link,
    final_risk_level,
    risk_summary,
    ROW_NUMBER() OVER (PARTITION BY estimated_country ORDER BY confidence_percentage DESC) as rn
  FROM `psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries`
  WHERE estimated_country != 'Unknown'
) r ON s.country = r.estimated_country AND r.rn = 1
WHERE s.action_required != 'NORMAL'
ORDER BY s.potential_loss_usd DESC;