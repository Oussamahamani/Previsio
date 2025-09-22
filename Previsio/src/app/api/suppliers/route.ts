import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

export async function GET() {
  const query = `
    SELECT
      supplier_id,
      supplier_name,
      category,
      industry,
      city,
      country,
      country_code,
      ST_X(location) as longitude,
      ST_Y(location) as latitude,
      customers,
      importance_level,
      annual_volume_usd,
      products
    FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.suppliers\`
    ORDER BY annual_volume_usd DESC
  `;

  try {
    const [rows] = await bigquery.query(query);
    const data = rows.map(row => ({
      id: row.supplier_id,
      name: row.supplier_name,
      category: row.category,
      industry: row.industry,
      location: {
        city: row.city,
        country: row.country,
        countryCode: row.country_code,
        coordinates: {
          lat: row.latitude,
          lng: row.longitude
        }
      },
      customers: row.customers,
      importanceLevel: row.importance_level,
      annualVolume: row.annual_volume_usd,
      products: row.products,
      formattedVolume: `$${(row.annual_volume_usd / 1000000).toFixed(1)}M`
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching suppliers:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}