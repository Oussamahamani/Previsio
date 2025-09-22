import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

export async function GET() {
  const query = `
    SELECT
      sri.supplier_id,
      sri.supplier_name,
      sri.category,
      sri.country,
      sri.importance_level,
      sri.action_required,
      sri.risk_count,
      sri.max_confidence,
      sri.risk_types,
      sri.sample_summaries as top_risk_summary,
      sri.potential_loss_usd,
      FORMAT('$%.1fM', sri.potential_loss_usd / 1000000) as potential_loss_formatted,
      sri.customers,
      -- Get actual risk details with source URLs
      ARRAY_AGG(
        STRUCT(
          rc.risk_type,
          rc.confidence_percentage,
          rc.final_risk_level,
          rc.risk_summary,
          rc.source_url
        ) ORDER BY rc.confidence_percentage DESC LIMIT 3
      ) as risk_details
    FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\` sri
    LEFT JOIN \`psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries\` rc
      ON sri.country = rc.estimated_country
    WHERE sri.risk_count > 0
    GROUP BY
      sri.supplier_id, sri.supplier_name, sri.category, sri.country,
      sri.importance_level, sri.action_required, sri.risk_count,
      sri.max_confidence, sri.risk_types, sri.sample_summaries,
      sri.potential_loss_usd, sri.customers
    ORDER BY sri.potential_loss_usd DESC
  `;

  try {
    const [rows] = await bigquery.query(query);
    const data = rows.map(row => ({
      id: row.supplier_id,
      name: row.supplier_name,
      category: row.category,
      country: row.country,
      importanceLevel: row.importance_level,
      actionRequired: row.action_required,
      riskCount: row.risk_count || 0,
      maxConfidence: row.max_confidence || 0,
      riskTypes: row.risk_types,
      topRiskSummary: row.top_risk_summary,
      potentialLoss: row.potential_loss_usd || 0,
      potentialLossFormatted: row.potential_loss_formatted || '$0.0M',
      customers: row.customers,
      actionColor: getActionColor(row.action_required),
      riskScore: calculateRiskScore(row.max_confidence, row.risk_count, row.importance_level),
      riskDetails: row.risk_details || []
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching detailed risks:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

function getActionColor(actionRequired: string) {
  switch (actionRequired?.toLowerCase()) {
    case 'immediate_action': return '#dc2626';
    case 'monitor_closely': return '#ea580c';
    case 'watch': return '#d97706';
    case 'normal': return '#10b981';
    default: return '#6b7280';
  }
}

function calculateRiskScore(confidence: number, riskCount: number, importance: string) {
  let score = confidence || 0;
  score += (riskCount || 0) * 2;

  if (importance === 'CRITICAL') score += 10;
  else if (importance === 'HIGH') score += 5;

  return Math.min(score, 100);
}