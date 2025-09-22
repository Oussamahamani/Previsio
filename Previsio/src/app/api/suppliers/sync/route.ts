import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

// Geographic coordinates lookup
const countryCoordinates: Record<string, { lat: number; lng: number; code: string; city: string }> = {
  'China': { lat: 31.2304, lng: 121.4737, code: 'CH', city: 'Shanghai' },
  'Germany': { lat: 48.78, lng: 9.18, code: 'GM', city: 'Stuttgart' },
  'Japan': { lat: 35.6895, lng: 139.6917, code: 'JA', city: 'Tokyo' },
  'South Korea': { lat: 37.5665, lng: 126.978, code: 'KS', city: 'Seoul' },
  'Taiwan': { lat: 25.033, lng: 121.5654, code: 'TW', city: 'Taipei' },
  'United Kingdom': { lat: 53.4808, lng: -2.2426, code: 'UK', city: 'Manchester' },
  'Italy': { lat: 45.4642, lng: 9.19, code: 'IT', city: 'Milan' },
  'India': { lat: 19.076, lng: 72.8777, code: 'IN', city: 'Mumbai' },
  'Vietnam': { lat: 10.8231, lng: 106.6297, code: 'VM', city: 'Ho Chi Minh City' },
  'Singapore': { lat: 1.3521, lng: 103.8198, code: 'SG', city: 'Singapore' },
  'United States': { lat: 40.7128, lng: -74.006, code: 'US', city: 'New York' },
  'France': { lat: 48.8566, lng: 2.3522, code: 'FR', city: 'Paris' },
  'Netherlands': { lat: 52.3676, lng: 4.9041, code: 'NL', city: 'Amsterdam' },
  'Canada': { lat: 43.6532, lng: -79.3832, code: 'CA', city: 'Toronto' },
  'Australia': { lat: -33.8688, lng: 151.2093, code: 'AU', city: 'Sydney' },
  'Norway': { lat: 59.9139, lng: 10.7522, code: 'NO', city: 'Oslo' },
  'Switzerland': { lat: 46.9481, lng: 7.4474, code: 'CH', city: 'Bern' }
};

const categoryToIndustry: Record<string, string> = {
  'Semiconductors': 'Technology',
  'Electronics': 'Technology',
  'Technology Services': 'Technology',
  'Automotive Parts': 'Automotive',
  'Raw Materials': 'Manufacturing',
  'Manufacturing': 'Manufacturing',
  'Energy & Power': 'Energy',
  'Logistics & Distribution': 'Logistics',
  'Shipping & Ports': 'Logistics',
  'Transportation': 'Logistics'
};

export async function POST() {
  try {
    // Get suppliers from risk assessment table that aren't in main suppliers table
    const missingFromMainQuery = `
      SELECT DISTINCT
        r.supplier_id,
        r.supplier_name,
        r.category,
        r.country,
        r.importance_level,
        r.customers,
        r.potential_loss_usd
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\` r
      LEFT JOIN \`psychic-droplet-472117-r9.supply_chain_hackathon.suppliers\` s
        ON r.supplier_id = s.supplier_id
      WHERE s.supplier_id IS NULL
    `;

    const [missingSuppliers] = await bigquery.query(missingFromMainQuery);

    let addedCount = 0;
    const errors: string[] = [];

    for (const supplier of missingSuppliers) {
      try {
        const geoData = countryCoordinates[supplier.country] || {
          lat: 0, lng: 0, code: 'XX', city: 'Unknown'
        };
        const industry = categoryToIndustry[supplier.category] || 'Other';
        const annualVolume = Math.floor(supplier.potential_loss_usd ?
          Math.max(supplier.potential_loss_usd * (3 + Math.random() * 7), 1000000) :
          Math.random() * 5000000 + 1000000);

        const insertQuery = `
          INSERT INTO \`psychic-droplet-472117-r9.supply_chain_hackathon.suppliers\`
          (
            supplier_id,
            supplier_name,
            category,
            industry,
            city,
            country,
            country_code,
            location,
            customers,
            importance_level,
            annual_volume_usd,
            products
          )
          VALUES (
            @supplierId,
            @name,
            @category,
            @industry,
            @city,
            @country,
            @countryCode,
            ST_GEOGPOINT(@longitude, @latitude),
            @customers,
            @importanceLevel,
            @annualVolume,
            @products
          )
        `;

        await bigquery.query({
          query: insertQuery,
          params: {
            supplierId: supplier.supplier_id,
            name: supplier.supplier_name,
            category: supplier.category,
            industry,
            city: geoData.city,
            country: supplier.country,
            countryCode: geoData.code,
            longitude: geoData.lng,
            latitude: geoData.lat,
            customers: (supplier.customers && supplier.customers.length > 0) ? supplier.customers : ['No customers specified'],
            importanceLevel: supplier.importance_level,
            annualVolume,
            products: `${supplier.category} products and services`
          }
        });

        addedCount++;
      } catch (error) {
        errors.push(`Failed to sync ${supplier.supplier_name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Synchronized ${addedCount} suppliers to main table`,
      details: {
        addedCount,
        totalMissing: missingSuppliers.length,
        errors: errors.length > 0 ? errors : undefined
      }
    });

  } catch (error) {
    console.error('Error synchronizing suppliers:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}