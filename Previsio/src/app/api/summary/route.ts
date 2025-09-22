import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

export async function GET() {
  const query = `
    SELECT
      'summary' as type,
      COUNT(*) as total_suppliers,
      COUNT(CASE WHEN risk_count > 0 THEN 1 END) as suppliers_at_risk,
      SUM(potential_loss_usd) as total_potential_loss,
      COUNT(CASE WHEN action_required = 'MONITOR_CLOSELY' THEN 1 END) as monitor_closely,
      COUNT(CASE WHEN action_required = 'WATCH' THEN 1 END) as watch_needed,
      MAX(max_confidence) as highest_risk_confidence
    FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`

    UNION ALL

    SELECT
      'risks' as type,
      COUNT(*) as total_risks,
      COUNT(DISTINCT estimated_country) as countries_affected,
      COUNT(DISTINCT risk_type) as risk_types_detected,
      CAST(AVG(confidence_percentage) AS INT64) as avg_confidence,
      COUNT(CASE WHEN final_risk_level = 'HIGH' THEN 1 END) as high_risks,
      COUNT(CASE WHEN final_risk_level = 'MEDIUM' THEN 1 END) as medium_risks
    FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries\`
    WHERE estimated_country != 'Unknown'
  `;

  try {
    const [rows] = await bigquery.query(query);
    const summaryRow = rows.find(row => row.type === 'summary');
    const risksRow = rows.find(row => row.type === 'risks');

    const data = {
      suppliers: {
        total: summaryRow?.total_suppliers || 0,
        atRisk: summaryRow?.suppliers_at_risk || 0,
        monitorClosely: summaryRow?.monitor_closely || 0,
        watchNeeded: summaryRow?.watch_needed || 0,
        totalPotentialLoss: summaryRow?.total_potential_loss || 0,
        totalPotentialLossFormatted: `$${((summaryRow?.total_potential_loss || 0) / 1000000).toFixed(1)}M`,
        highestRiskConfidence: summaryRow?.highest_risk_confidence || 0
      },
      risks: {
        total: risksRow?.total_risks || 0,
        countriesAffected: risksRow?.countries_affected || 0,
        riskTypesDetected: risksRow?.risk_types_detected || 0,
        avgConfidence: risksRow?.avg_confidence || 0,
        highRisks: risksRow?.high_risks || 0,
        mediumRisks: risksRow?.medium_risks || 0
      }
    };

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching summary:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}