 export function query(time,partiTionTime) {
    return `CREATE OR REPLACE TABLE \`psychic-droplet-472117-r9.supply_chain_hackathon.filtered_news_data\` AS
SELECT 
  GKGRECORDID,
  DocumentIdentifier,
  V2Themes,
  V2Locations,
  V2Tone,
  CONCAT('Supply chain news: ', 
         REPLACE(V2Themes, ',', ' '),
         ' Location: ', IFNULL(V2Locations, '')) AS content
FROM \`gdelt-bq.gdeltv2.gkg_partitioned\` 
WHERE TIMESTAMP_TRUNC(_PARTITIONTIME, DAY) = TIMESTAMP("${partiTionTime}")
  AND Date = ${time}
  AND (
    -- Geographic filtering: Major supply chain countries
    CONTAINS_SUBSTR(V2Locations, 'US#') OR  -- United States
    CONTAINS_SUBSTR(V2Locations, 'CH#') OR  -- China
    CONTAINS_SUBSTR(V2Locations, 'GM#') OR  -- Germany
    CONTAINS_SUBSTR(V2Locations, 'JA#') OR  -- Japan
    CONTAINS_SUBSTR(V2Locations, 'KS#') OR  -- South Korea
    CONTAINS_SUBSTR(V2Locations, 'UK#') OR  -- United Kingdom
    CONTAINS_SUBSTR(V2Locations, 'FR#') OR  -- France
    CONTAINS_SUBSTR(V2Locations, 'IT#') OR  -- Italy
    CONTAINS_SUBSTR(V2Locations, 'NL#') OR  -- Netherlands
    CONTAINS_SUBSTR(V2Locations, 'PL#') OR  -- Poland
    CONTAINS_SUBSTR(V2Locations, 'CZ#') OR  -- Czech Republic
    CONTAINS_SUBSTR(V2Locations, 'HU#') OR  -- Hungary
    CONTAINS_SUBSTR(V2Locations, 'IN#') OR  -- India
    CONTAINS_SUBSTR(V2Locations, 'TH#') OR  -- Thailand
    CONTAINS_SUBSTR(V2Locations, 'VM#') OR  -- Vietnam
    CONTAINS_SUBSTR(V2Locations, 'MY#') OR  -- Malaysia
    CONTAINS_SUBSTR(V2Locations, 'SG#') OR  -- Singapore
    CONTAINS_SUBSTR(V2Locations, 'TW#') OR  -- Taiwan
    CONTAINS_SUBSTR(V2Locations, 'ID#') OR  -- Indonesia
    CONTAINS_SUBSTR(V2Locations, 'RP#') OR  -- Philippines
    CONTAINS_SUBSTR(V2Locations, 'BG#') OR  -- Bangladesh
    CONTAINS_SUBSTR(V2Locations, 'PK#') OR  -- Pakistan
    CONTAINS_SUBSTR(V2Locations, 'LK#') OR  -- Sri Lanka
    CONTAINS_SUBSTR(V2Locations, 'SF#') OR  -- South Africa
    CONTAINS_SUBSTR(V2Locations, 'NI#') OR  -- Nigeria
    CONTAINS_SUBSTR(V2Locations, 'EG#') OR  -- Egypt
    CONTAINS_SUBSTR(V2Locations, 'KE#') OR  -- Kenya
    CONTAINS_SUBSTR(V2Locations, 'ET#') OR  -- Ethiopia
    CONTAINS_SUBSTR(V2Locations, 'GH#') OR  -- Ghana
    CONTAINS_SUBSTR(V2Locations, 'MO#') OR  -- Morocco
    CONTAINS_SUBSTR(V2Locations, 'BR#') OR  -- Brazil
    CONTAINS_SUBSTR(V2Locations, 'MX#') OR  -- Mexico
    CONTAINS_SUBSTR(V2Locations, 'CA#') OR  -- Canada
    CONTAINS_SUBSTR(V2Locations, 'AR#') OR  -- Argentina
    CONTAINS_SUBSTR(V2Locations, 'CL#') OR  -- Chile
    CONTAINS_SUBSTR(V2Locations, 'SA#') OR  -- Saudi Arabia
    CONTAINS_SUBSTR(V2Locations, 'AE#') OR  -- UAE
    CONTAINS_SUBSTR(V2Locations, 'TU#') OR  -- Turkey
    CONTAINS_SUBSTR(V2Locations, 'IS#') OR  -- Israel
    CONTAINS_SUBSTR(V2Locations, 'AS#') OR  -- Australia
    CONTAINS_SUBSTR(V2Locations, 'RS#')     -- Russia
  )
  AND (
    -- Supply chain relevant themes
    CONTAINS_SUBSTR(V2Themes, 'SHORTAGE') OR
    CONTAINS_SUBSTR(V2Themes, 'CYBER_ATTACK') OR
    CONTAINS_SUBSTR(V2Themes, 'MARITIME_INCIDENT') OR
    CONTAINS_SUBSTR(V2Themes, 'MANMADE_DISASTER_POWER_OUTAGE') OR
    CONTAINS_SUBSTR(V2Themes, 'NATURAL_DISASTER_FLOODING') OR
    CONTAINS_SUBSTR(V2Themes, 'EVACUATION') OR
    (CONTAINS_SUBSTR(V2Themes, 'AIRPORT') AND CONTAINS_SUBSTR(V2Themes, 'CLOSURE')) OR
    (CONTAINS_SUBSTR(V2Themes, 'PORT') AND CONTAINS_SUBSTR(V2Themes, 'DISRUPTION')) OR
    CONTAINS_SUBSTR(V2Themes, 'STRIKE') OR
    CONTAINS_SUBSTR(V2Themes, 'INDUSTRIAL_ACCIDENT')
  )
LIMIT 500;

-- STEP 2: Generate Embeddings for News Data
CREATE OR REPLACE TABLE \`psychic-droplet-472117-r9.supply_chain_hackathon.news_embeddings\` AS
SELECT
  news.GKGRECORDID,
  news.DocumentIdentifier,
  news.V2Themes,
  news.V2Locations,
  news.V2Tone,
  embeddings.ml_generate_embedding_result AS news_embedding
FROM
  \`psychic-droplet-472117-r9.supply_chain_hackathon.filtered_news_data\` AS news
JOIN
  ML.GENERATE_EMBEDDING(
    MODEL \`psychic-droplet-472117-r9.supply_chain_hackathon.embedding_model\`,
    (
      SELECT
        GKGRECORDID,
        content
      FROM
        \`psychic-droplet-472117-r9.supply_chain_hackathon.filtered_news_data\`
    ),
    STRUCT(TRUE AS flatten_json_output)
  ) AS embeddings
ON news.GKGRECORDID = embeddings.GKGRECORDID;



-- STEP 3: Perform Vector Similarity Search (Semantic Only)
CREATE OR REPLACE TABLE \`psychic-droplet-472117-r9.supply_chain_hackathon.detected_risks\` AS
SELECT 
  news.GKGRECORDID,
  news.DocumentIdentifier,
  news.V2Themes,
  news.V2Locations,
  risk.risk_id,
  risk.risk_type,
  risk.severity_score,
  ML.DISTANCE(news.news_embedding, risk.pattern_embedding, 'COSINE') AS similarity_score,
  ROUND((1 - ML.DISTANCE(news.news_embedding, risk.pattern_embedding, 'COSINE')) * 100, 1) AS confidence_percentage
FROM 
  \`psychic-droplet-472117-r9.supply_chain_hackathon.news_embeddings\` AS news
CROSS JOIN 
  \`psychic-droplet-472117-r9.supply_chain_hackathon.risk_embeddings\` AS risk
WHERE 
  -- Pure semantic filtering - only confidence threshold
  ML.DISTANCE(news.news_embedding, risk.pattern_embedding, 'COSINE') < 0.5
  AND ROUND((1 - ML.DISTANCE(news.news_embedding, risk.pattern_embedding, 'COSINE')) * 100, 1) > 55
ORDER BY 
  confidence_percentage DESC;

-- STEP 5: View Final Results
SELECT 
  risk_type,
  confidence_percentage,
  severity_score,
  DocumentIdentifier,
  SUBSTR(V2Themes, 1, 200) as themes_preview
FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.detected_risks\`
ORDER BY confidence_percentage DESC
`}