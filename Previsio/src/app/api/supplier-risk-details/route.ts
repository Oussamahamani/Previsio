import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const supplierId = searchParams.get('supplierId');
    const timeFilter = searchParams.get('timeFilter') || 'week'; // hour, day, week, month, all
    // const includeHistorical = searchParams.get('includeHistorical') === 'true';

    if (!supplierId) {
      return NextResponse.json(
        { success: false, error: 'Supplier ID is required' },
        { status: 400 }
      );
    }

  let timeCondition = '';
  switch (timeFilter) {
    case 'hour':
      timeCondition = `AND PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(r.GKGRECORDID, 1, 14)) >= DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 1 HOUR)`;
      break;
    case 'day':
      timeCondition = `AND PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(r.GKGRECORDID, 1, 14)) >= DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 1 DAY)`;
      break;
    case 'week':
      timeCondition = `AND PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(r.GKGRECORDID, 1, 14)) >= DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 7 DAY)`;
      break;
    case 'month':
      timeCondition = `AND PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(r.GKGRECORDID, 1, 14)) >= DATETIME_SUB(CURRENT_DATETIME(), INTERVAL 30 DAY)`;
      break;
    case 'all':
    default:
      timeCondition = '';
      break;
  }

  // Simplified approach: Get supplier info first, then get risks
  const supplierQuery = `
    SELECT DISTINCT
      supplier_id,
      supplier_name,
      category,
      country,
      importance_level,
      potential_loss_usd,
      customers
    FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
    WHERE supplier_id = @supplierId
  `;

    // Get supplier info first
    const [supplierRows] = await bigquery.query({
      query: supplierQuery,
      params: { supplierId }
    });

    if (supplierRows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Supplier not found' },
        { status: 404 }
      );
    }

    const supplier = supplierRows[0];

    // Get recent risks for this supplier by matching country
    const risksQuery = `
      SELECT
        r.GKGRECORDID,
        r.risk_type,
        r.confidence_percentage,
        r.final_risk_level,
        r.risk_summary,
        r.source_url,
        r.estimated_country,
        PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(r.GKGRECORDID, 1, 14)) as event_date
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.risk_countries\` r
      WHERE r.estimated_country = @supplierCountry
      ${timeCondition}
      ORDER BY PARSE_DATETIME('%Y%m%d%H%M%S', SUBSTR(r.GKGRECORDID, 1, 14)) DESC
      LIMIT 50
    `;

    const [riskRows] = await bigquery.query({
      query: risksQuery,
      params: { supplierCountry: supplier.country }
    });

    // Calculate risk summary from the fetched risks
    const totalRisks = riskRows.length;
    const confidenceValues = riskRows.map(r => r.confidence_percentage).filter(c => c);
    const avgConfidence = confidenceValues.length > 0 ? confidenceValues.reduce((a, b) => a + b, 0) / confidenceValues.length : 0;
    const maxConfidence = confidenceValues.length > 0 ? Math.max(...confidenceValues) : 0;

    const criticalCount = riskRows.filter(r => r.final_risk_level === 'CRITICAL').length;
    const highCount = riskRows.filter(r => r.final_risk_level === 'HIGH').length;
    const mediumCount = riskRows.filter(r => r.final_risk_level === 'MEDIUM').length;
    const lowCount = riskRows.filter(r => r.final_risk_level === 'LOW').length;

    const riskTypes = [...new Set(riskRows.map(r => r.risk_type).filter(Boolean))].join(', ');
    const riskLevels = [...new Set(riskRows.map(r => r.final_risk_level).filter(Boolean))].join(', ');

    // Create summary object for action/insight generation
    const summaryData = {
      total_risks: totalRisks,
      avg_confidence: avgConfidence,
      max_confidence: maxConfidence,
      critical_count: criticalCount,
      high_count: highCount,
      medium_count: mediumCount,
      low_count: lowCount,
      importance_level: supplier.importance_level,
      potential_loss_usd: supplier.potential_loss_usd,
      all_risk_types: riskTypes,
      country: supplier.country
    };

    const data = {
      supplier: {
        id: supplier.supplier_id,
        name: supplier.supplier_name,
        category: supplier.category,
        country: supplier.country,
        importanceLevel: supplier.importance_level,
        potentialLoss: supplier.potential_loss_usd,
        potentialLossFormatted: formatCurrency(supplier.potential_loss_usd),
        customers: supplier.customers
      },
      riskSummary: {
        totalRisks,
        avgConfidence: Math.round(avgConfidence),
        maxConfidence,
        riskTypes,
        riskLevels,
        criticalCount,
        highCount,
        mediumCount,
        lowCount,
        riskScore: calculateDetailedRiskScore(summaryData)
      },
      recentRisks: riskRows.slice(0, 10).map(risk => ({
        id: risk.GKGRECORDID,
        riskType: risk.risk_type,
        confidence: risk.confidence_percentage,
        riskLevel: risk.final_risk_level,
        summary: risk.risk_summary,
        sourceUrl: risk.source_url,
        eventDate: risk.event_date ? new Date(risk.event_date.value).toISOString() : null,
        timeAgo: risk.event_date ? getTimeAgo(new Date(risk.event_date.value)) : null
      })),
      riskTrends: [], // Simplified for now - can add later if needed
      actionItems: generateActionItems(summaryData),
      riskInsights: generateRiskInsights(summaryData)
    };

    return NextResponse.json({ success: true, data });

  } catch (error) {
    console.error('Error fetching supplier risk details:', error);
    return NextResponse.json(
      { success: false, error: `Database error: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 500 }
    );
  }
}

function formatCurrency(amount: number): string {
  if (!amount) return '$0';
  if (amount >= 1000000) {
    return `$${(amount / 1000000).toFixed(1)}M`;
  } else if (amount >= 1000) {
    return `$${(amount / 1000).toFixed(0)}K`;
  }
  return `$${amount.toFixed(0)}`;
}

interface SupplierRiskData {
  max_confidence?: number;
  total_risks?: number;
  critical_count?: number;
  high_count?: number;
  medium_count?: number;
  low_count?: number;
  importance_level?: string;
}

function calculateDetailedRiskScore(supplier: SupplierRiskData): number {
  let score = 0;

  // Base confidence score
  score += (supplier.max_confidence || 0) * 0.4;

  // Risk count impact
  const riskCount = supplier.total_risks || 0;
  score += Math.min(riskCount * 3, 30);

  // Risk level distribution
  score += (supplier.critical_count || 0) * 8;
  score += (supplier.high_count || 0) * 5;
  score += (supplier.medium_count || 0) * 2;
  score += (supplier.low_count || 0) * 0.5;

  // Importance multiplier
  if (supplier.importance_level === 'CRITICAL') score *= 1.2;
  else if (supplier.importance_level === 'HIGH') score *= 1.1;

  return Math.min(Math.round(score), 100);
}

function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 60) {
    return `${diffMinutes} min ago`;
  } else if (diffHours < 24) {
    return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  } else {
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  }
}

function generateActionItems(supplier: SupplierRiskData): string[] {
  const actions = [];
  const criticalCount = supplier.critical_count || 0;
  const highCount = supplier.high_count || 0;
  const totalRisks = supplier.total_risks || 0;

  if (criticalCount > 0) {
    actions.push(`🚨 Address ${criticalCount} critical risk${criticalCount > 1 ? 's' : ''} immediately`);
  }

  if (highCount > 2) {
    actions.push(`⚠️ Develop contingency plans for ${highCount} high-priority risks`);
  }

  if (totalRisks > 10) {
    actions.push(`📊 Consider diversifying supplier base due to high risk concentration`);
  }

  if (supplier.importance_level === 'CRITICAL' && totalRisks > 0) {
    actions.push(`🎯 Establish dedicated monitoring for this critical supplier`);
  }

  if ((supplier.max_confidence || 0) > 80) {
    actions.push(`🔍 Investigate high-confidence risk indicators for immediate response`);
  }

  if (actions.length === 0) {
    actions.push(`✅ Continue standard monitoring protocols`);
  }

  return actions;
}

function generateRiskInsights(supplier: SupplierRiskData & { potential_loss_usd?: number; all_risk_types?: string; country?: string; avg_confidence?: number }): string[] {
  const insights = [];
  const totalRisks = supplier.total_risks || 0;
  const avgConfidence = supplier.avg_confidence || 0;

  if (totalRisks === 0) {
    insights.push(`✅ No significant risks detected in the selected timeframe`);
  } else {
    insights.push(`📈 ${totalRisks} risk event${totalRisks > 1 ? 's' : ''} identified with ${avgConfidence}% average confidence`);
  }

  const riskTypes = supplier.all_risk_types ? supplier.all_risk_types.split(',') : [];
  if (riskTypes.length > 3) {
    insights.push(`🔄 Diverse risk exposure across ${riskTypes.length} different categories`);
  }

  if ((supplier.potential_loss_usd || 0) > 1000000) {
    insights.push(`💰 High financial exposure: ${formatCurrency(supplier.potential_loss_usd || 0)} potential impact`);
  }

  if (supplier.country && totalRisks > 0) {
    insights.push(`🌍 Geographic concentration in ${supplier.country} creates location-based vulnerability`);
  }

  return insights;
}