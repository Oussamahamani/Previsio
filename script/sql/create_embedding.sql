CREATE OR REPLACE TABLE `psychic-droplet-472117-r9.supply_chain_hackathon.risk_embeddings` AS
SELECT
  patterns.risk_id,
  patterns.risk_type,
  patterns.pattern_text,
  patterns.severity_score,
  embeddings.ml_generate_embedding_result AS pattern_embedding
FROM
  `psychic-droplet-472117-r9.supply_chain_hackathon.risk_patterns` AS patterns
JOIN
  ML.GENERATE_EMBEDDING(
    MODEL `psychic-droplet-472117-r9.supply_chain_hackathon.embedding_model`,
    (
      SELECT
        risk_id,
        pattern_text AS content
      FROM
        `psychic-droplet-472117-r9.supply_chain_hackathon.risk_patterns`
    ),
    STRUCT(TRUE AS flatten_json_output)
  ) AS embeddings
ON patterns.risk_id = embeddings.risk_id;
