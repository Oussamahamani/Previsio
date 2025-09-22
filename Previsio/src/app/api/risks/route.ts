import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const timeFilter = searchParams.get('timeFilter') || 'hour'; // hour, day, week, all
  const riskLevel = searchParams.get('riskLevel') || 'all'; // all, critical, high, medium, low

  let timeCondition = '';
  switch (timeFilter) {
    case 'hour':
      timeCondition = `AND PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(GKGRECORDID, 1, 14)) >= DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 1 HOUR)`;
      break;
    case 'day':
      timeCondition = `AND PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(GKGRECORDID, 1, 14)) >= DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 1 DAY)`;
      break;
    case 'week':
      timeCondition = `AND PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(GKGRECORDID, 1, 14)) >= DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 7 DAY)`;
      break;
    case 'all':
    default:
      timeCondition = '';
      break;
  }

  let riskCondition = '';
  if (riskLevel !== 'all') {
    riskCondition = `AND UPPER(final_risk_level) = UPPER('${riskLevel}')`;
  }

  // Check if dismissed_risks table exists
  let excludeDismissedCondition = '';
  try {
    const checkTableQuery = `
      SELECT table_name
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.INFORMATION_SCHEMA.TABLES\`
      WHERE table_name = 'dismissed_risks'
    `;
    const [checkRows] = await bigquery.query(checkTableQuery);

    if (checkRows.length > 0) {
      excludeDismissedCondition = `
        AND NOT EXISTS (
          SELECT 1 FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.dismissed_risks\` dr
          WHERE dr.risk_id = GKGRECORDID
        )
      `;
    }
  } catch {
    console.log('Dismissed risks table not available, showing all risks');
  }

  const query = `
    SELECT
      GKGRECORDID,
      risk_type,
      confidence_percentage,
      final_risk_level,
      risk_summary,
      source_url,
      estimated_country,
      PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(GKGRECORDID, 1, 14)) as event_date
    FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries\`
    WHERE estimated_country != 'Unknown'
    ${timeCondition}
    ${riskCondition}
    ${excludeDismissedCondition}
    ORDER BY PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(GKGRECORDID, 1, 14)) DESC, confidence_percentage DESC
    LIMIT 50
  `;

  try {
    const [rows] = await bigquery.query(query);
    const data = rows.map(row => ({
      id: row.GKGRECORDID,
      riskType: row.risk_type,
      confidence: row.confidence_percentage,
      riskLevel: row.final_risk_level,
      summary: row.risk_summary,
      sourceUrl: row.source_url,
      country: row.estimated_country,
      formattedConfidence: `${row.confidence_percentage}%`,
      riskColor: getRiskColor(row.final_risk_level),
      eventDate: row.event_date ? new Date(row.event_date.value).toISOString() : null
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching risks:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

function getRiskColor(riskLevel: string) {
  switch (riskLevel?.toLowerCase()) {
    case 'critical': return '#dc2626';
    case 'high': return '#ea580c';
    case 'medium': return '#d97706';
    case 'low': return '#84cc16';
    default: return '#6b7280';
  }
}