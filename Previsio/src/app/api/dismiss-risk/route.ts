import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

export async function POST(request: Request) {
  try {
    const { riskId, userId = 'dashboard_user', reason = 'dismissed' } = await request.json();

    if (!riskId) {
      return NextResponse.json(
        { success: false, error: 'Risk ID is required' },
        { status: 400 }
      );
    }

    // Optimized: Single query that creates table and inserts data with risk validation
    const dismissQuery = `
      CREATE TABLE IF NOT EXISTS \`psychic-droplet-472117-r9.supply_chain_hackathon.dismissed_risks\` (
        risk_id STRING,
        dismissed_by STRING,
        dismissed_at TIMESTAMP,
        reason STRING,
        risk_type STRING,
        country STRING
      );

      INSERT INTO \`psychic-droplet-472117-r9.supply_chain_hackathon.dismissed_risks\`
      (risk_id, dismissed_by, dismissed_at, reason, risk_type, country)
      SELECT
        @riskId,
        @userId,
        CURRENT_TIMESTAMP(),
        @reason,
        r.risk_type,
        r.estimated_country
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries\` r
      WHERE r.GKGRECORDID = @riskId
      AND NOT EXISTS (
        SELECT 1 FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.dismissed_risks\` dr
        WHERE dr.risk_id = @riskId
      )
    `;

    const [result] = await bigquery.query({
      query: dismissQuery,
      params: {
        riskId,
        userId,
        reason
      }
    });

    // Check if any rows were inserted
    if (result.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Risk not found or already dismissed' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Risk dismissed successfully',
      dismissedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error dismissing risk:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    // Get all dismissed risks with simplified query
    const query = `
      SELECT
        risk_id,
        dismissed_by,
        dismissed_at,
        reason,
        risk_type,
        country
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.dismissed_risks\`
      ORDER BY dismissed_at DESC
      LIMIT 100
    `;

    const [rows] = await bigquery.query(query);

    return NextResponse.json({
      success: true,
      data: rows.map(row => ({
        riskId: row.risk_id,
        dismissedBy: row.dismissed_by,
        dismissedAt: row.dismissed_at,
        reason: row.reason,
        riskType: row.risk_type || 'Unknown',
        country: row.country || 'Unknown'
      }))
    });

  } catch (error) {
    // If table doesn't exist, return empty data
    if (error instanceof Error && error.message?.includes('Table') && error.message?.includes('not found')) {
      return NextResponse.json({
        success: true,
        data: []
      });
    }

    console.error('Error fetching dismissed risks:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}