// =============================================================================
// SETUP QUERIES (RUN ONCE)
// =============================================================================
// One-time setup queries for creating tables and initial data

export const createSuppliersTableQuery = `
  CREATE OR REPLACE TABLE \`psychic-droplet-472117-r9.supply_chain_hackathon.suppliers\` AS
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
  ])
`;

export const createRiskCountriesTableQuery = `
  CREATE TABLE IF NOT EXISTS \`psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries\` (
    GKGRECORDID STRING,
    risk_type STRING,
    confidence_percentage FLOAT64,
    final_risk_level STRING,
    risk_summary STRING,
    source_url STRING,
    estimated_country STRING
  )
`;

export const createSupplierRiskImpactTableQuery = `
  CREATE TABLE IF NOT EXISTS \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\` (
    supplier_id STRING,
    supplier_name STRING,
    category STRING,
    industry STRING,
    country STRING,
    importance_level STRING,
    annual_volume_usd FLOAT64,
    customers ARRAY<STRING>,
    risk_count INT64,
    max_confidence FLOAT64,
    avg_confidence FLOAT64,
    risk_types STRING,
    sample_summaries STRING,
    action_required STRING,
    potential_loss_usd FLOAT64
  )
`;

export const createDashboardViewQuery = `
  CREATE OR REPLACE VIEW \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_dashboard\` AS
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
  FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
  WHERE action_required != 'NORMAL' OR risk_count > 0
  ORDER BY
    CASE action_required
      WHEN 'MONITOR_CLOSELY' THEN 1
      WHEN 'WATCH' THEN 2
      ELSE 3
    END,
    potential_loss_usd DESC
`;

// Export all setup queries
export const setupQueries = {
  createSuppliersTable: createSuppliersTableQuery,
  createRiskCountriesTable: createRiskCountriesTableQuery,
  createSupplierRiskImpactTable: createSupplierRiskImpactTableQuery,
  createDashboardView: createDashboardViewQuery
};