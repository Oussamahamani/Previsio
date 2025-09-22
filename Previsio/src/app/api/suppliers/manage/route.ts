import { NextResponse } from 'next/server';
import { BigQuery } from '@google-cloud/bigquery';

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || 'psychic-droplet-472117-r9',
});

// Generate a unique supplier ID
function generateSupplierId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 5);
  return `SUP${timestamp}${random}`.toUpperCase().substr(0, 8);
}

// Calculate importance level based on potential loss and category
function calculateImportanceLevel(potentialLoss: number, category: string): string {
  const criticalCategories = ['Semiconductors', 'Energy & Power', 'Raw Materials'];
  const highValueThreshold = 500000;
  const mediumValueThreshold = 100000;

  if (criticalCategories.includes(category) || potentialLoss >= highValueThreshold) {
    return 'CRITICAL';
  } else if (potentialLoss >= mediumValueThreshold) {
    return 'HIGH';
  } else {
    return 'MEDIUM';
  }
}

// Geographic coordinates lookup for countries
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
  'Brazil': { lat: -23.5505, lng: -46.6333, code: 'BR', city: 'São Paulo' },
  'Mexico': { lat: 19.4326, lng: -99.1332, code: 'MX', city: 'Mexico City' },
  'Thailand': { lat: 13.7563, lng: 100.5018, code: 'TH', city: 'Bangkok' },
  'Malaysia': { lat: 3.139, lng: 101.6869, code: 'MY', city: 'Kuala Lumpur' },
  'Norway': { lat: 59.9139, lng: 10.7522, code: 'NO', city: 'Oslo' },
  'Sweden': { lat: 59.3293, lng: 18.0686, code: 'SE', city: 'Stockholm' },
  'Denmark': { lat: 55.6761, lng: 12.5683, code: 'DK', city: 'Copenhagen' },
  'Finland': { lat: 60.1699, lng: 24.9384, code: 'FI', city: 'Helsinki' },
  'Switzerland': { lat: 46.9481, lng: 7.4474, code: 'CH', city: 'Bern' },
  'Austria': { lat: 48.2082, lng: 16.3738, code: 'AT', city: 'Vienna' },
  'Belgium': { lat: 50.8503, lng: 4.3517, code: 'BE', city: 'Brussels' },
  'Poland': { lat: 52.2297, lng: 21.0122, code: 'PL', city: 'Warsaw' }
};

// Industry mapping based on category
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

// POST: Add new supplier
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      name,
      category,
      country,
      customers = [],
      potentialLoss = 0,
      // contactEmail,
      // contactPhone,
      description
    } = body;

    // Validation
    if (!name || !category || !country) {
      return NextResponse.json(
        { success: false, error: 'Name, category, and country are required' },
        { status: 400 }
      );
    }

    // Check if supplier already exists
    const checkQuery = `
      SELECT supplier_id
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
      WHERE LOWER(supplier_name) = LOWER(@name) AND country = @country
      LIMIT 1
    `;

    const [existingSuppliers] = await bigquery.query({
      query: checkQuery,
      params: { name, country }
    });

    if (existingSuppliers.length > 0) {
      return NextResponse.json(
        { success: false, error: 'Supplier with this name already exists in this country' },
        { status: 409 }
      );
    }

    const supplierId = generateSupplierId();
    const importanceLevel = calculateImportanceLevel(potentialLoss, category);

    // Handle customers array for BigQuery ARRAY<STRING> type
    // Ensure we always have at least one element to avoid empty array type issues
    const customersArray = Array.isArray(customers) && customers.length > 0 ?
      customers :
      ['No customers specified'];

    // Get geographic and industry data
    const geoData = countryCoordinates[country] || {
      lat: 0, lng: 0, code: 'XX', city: 'Unknown'
    };
    const industry = categoryToIndustry[category] || 'Other';
    // Calculate realistic annual volume (typically 3-10x the potential loss) - ensure integer
    const annualVolume = Math.floor(potentialLoss ?
      Math.max(potentialLoss * (3 + Math.random() * 7), 1000000) :
      Math.random() * 5000000 + 1000000);

    // First, try to add missing columns if they don't exist
    try {
      const alterTableQuery = `
        ALTER TABLE \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
        ADD COLUMN IF NOT EXISTS contact_email STRING,
        ADD COLUMN IF NOT EXISTS contact_phone STRING,
        ADD COLUMN IF NOT EXISTS description STRING,
        ADD COLUMN IF NOT EXISTS created_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS last_updated TIMESTAMP
      `;
      await bigquery.query(alterTableQuery);
    } catch (error) {
      console.log('Table columns may already exist:', error instanceof Error ? error.message : 'Unknown error');
    }

    // Insert new supplier
    const insertQuery = `
      INSERT INTO \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
      (
        supplier_id,
        supplier_name,
        category,
        country,
        importance_level,
        action_required,
        risk_count,
        max_confidence,
        risk_types,
        sample_summaries,
        potential_loss_usd,
        customers
      )
      VALUES (
        @supplierId,
        @name,
        @category,
        @country,
        @importanceLevel,
        'NORMAL',
        0,
        0,
        NULL,
        NULL,
        @potentialLoss,
        @customers
      )
    `;

    await bigquery.query({
      query: insertQuery,
      params: {
        supplierId,
        name,
        category,
        country,
        importanceLevel,
        potentialLoss,
        customers: customersArray
      }
    });

    // Also insert into the main suppliers table for map display
    const mainSuppliersQuery = `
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

    try {
      await bigquery.query({
        query: mainSuppliersQuery,
        params: {
          supplierId,
          name,
          category,
          industry,
          city: geoData.city,
          country,
          countryCode: geoData.code,
          longitude: geoData.lng,
          latitude: geoData.lat,
          customers: customersArray,
          importanceLevel,
          annualVolume,
          products: description || `${category} products and services`
        }
      });
    } catch (error) {
      console.log('Failed to insert into main suppliers table:', error instanceof Error ? error.message : 'Unknown error');
      // Continue anyway, risk assessment table insertion was successful
    }

    return NextResponse.json({
      success: true,
      message: 'Supplier added successfully',
      supplier: {
        id: supplierId,
        name,
        category,
        country,
        importanceLevel,
        potentialLoss,
        customers
      }
    });

  } catch (error) {
    console.error('Error adding supplier:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// DELETE: Remove supplier
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const supplierId = searchParams.get('supplierId');

    if (!supplierId) {
      return NextResponse.json(
        { success: false, error: 'Supplier ID is required' },
        { status: 400 }
      );
    }

    // Check if supplier exists
    const checkQuery = `
      SELECT supplier_id, supplier_name
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
      WHERE supplier_id = @supplierId
    `;

    const [suppliers] = await bigquery.query({
      query: checkQuery,
      params: { supplierId }
    });

    if (suppliers.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Supplier not found' },
        { status: 404 }
      );
    }

    const supplier = suppliers[0];

    // Create backup record before deletion (simplified)
    const createBackupTableQuery = `
      CREATE TABLE IF NOT EXISTS \`psychic-droplet-472117-r9.supply_chain_hackathon.deleted_suppliers\` (
        supplier_id STRING,
        supplier_name STRING,
        category STRING,
        country STRING,
        importance_level STRING,
        deleted_by STRING,
        deleted_at TIMESTAMP
      )
    `;

    const backupQuery = `
      INSERT INTO \`psychic-droplet-472117-r9.supply_chain_hackathon.deleted_suppliers\`
      (supplier_id, supplier_name, category, country, importance_level, deleted_by, deleted_at)
      SELECT
        supplier_id,
        supplier_name,
        category,
        country,
        importance_level,
        'admin',
        CURRENT_TIMESTAMP()
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
      WHERE supplier_id = @supplierId
    `;

    try {
      await bigquery.query(createBackupTableQuery);
      await bigquery.query({
        query: backupQuery,
        params: { supplierId }
      });
    } catch (error) {
      console.log('Backup creation failed, proceeding with deletion:', error instanceof Error ? error.message : 'Unknown error');
    }

    // Delete supplier from both tables
    const deleteRiskQuery = `
      DELETE FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
      WHERE supplier_id = @supplierId
    `;

    const deleteMainQuery = `
      DELETE FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.suppliers\`
      WHERE supplier_id = @supplierId
    `;

    await bigquery.query({
      query: deleteRiskQuery,
      params: { supplierId }
    });

    try {
      await bigquery.query({
        query: deleteMainQuery,
        params: { supplierId }
      });
    } catch (error) {
      console.log('Failed to delete from main suppliers table:', error instanceof Error ? error.message : 'Unknown error');
      // Continue anyway, risk assessment table deletion was successful
    }

    return NextResponse.json({
      success: true,
      message: `Supplier "${supplier.supplier_name}" deleted successfully`,
      deletedSupplier: {
        id: supplier.supplier_id,
        name: supplier.supplier_name
      }
    });

  } catch (error) {
    console.error('Error deleting supplier:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// PUT: Update existing supplier
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      supplierId,
      name,
      category,
      country,
      customers,
      potentialLoss,
      contactEmail,
      contactPhone,
      description
    } = body;

    if (!supplierId) {
      return NextResponse.json(
        { success: false, error: 'Supplier ID is required' },
        { status: 400 }
      );
    }

    // Check if supplier exists
    const checkQuery = `
      SELECT supplier_id
      FROM \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
      WHERE supplier_id = @supplierId
    `;

    const [suppliers] = await bigquery.query({
      query: checkQuery,
      params: { supplierId }
    });

    if (suppliers.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Supplier not found' },
        { status: 404 }
      );
    }

    // Build dynamic update query
    const updates = [];
    const params: Record<string, string | number | string[]> = { supplierId };

    if (name !== undefined) {
      updates.push('supplier_name = @name');
      params.name = name;
    }
    if (category !== undefined) {
      updates.push('category = @category');
      params.category = category;
    }
    if (country !== undefined) {
      updates.push('country = @country');
      params.country = country;
    }
    if (customers !== undefined) {
      updates.push('customers = @customers');
      params.customers = JSON.stringify(customers);
    }
    if (potentialLoss !== undefined) {
      updates.push('potential_loss_usd = @potentialLoss');
      params.potentialLoss = potentialLoss;

      // Recalculate importance level if loss or category changed
      if (category !== undefined || potentialLoss !== undefined) {
        const newImportanceLevel = calculateImportanceLevel(potentialLoss, category);
        updates.push('importance_level = @importanceLevel');
        params.importanceLevel = newImportanceLevel;
      }
    }
    if (contactEmail !== undefined) {
      updates.push('contact_email = @contactEmail');
      params.contactEmail = contactEmail;
    }
    if (contactPhone !== undefined) {
      updates.push('contact_phone = @contactPhone');
      params.contactPhone = contactPhone;
    }
    if (description !== undefined) {
      updates.push('description = @description');
      params.description = description;
    }

    if (updates.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No fields to update' },
        { status: 400 }
      );
    }

    updates.push('last_updated = CURRENT_TIMESTAMP()');

    const updateQuery = `
      UPDATE \`psychic-droplet-472117-r9.supply_chain_hackathon.supplier_risk_impact\`
      SET ${updates.join(', ')}
      WHERE supplier_id = @supplierId
    `;

    await bigquery.query({
      query: updateQuery,
      params
    });

    return NextResponse.json({
      success: true,
      message: 'Supplier updated successfully'
    });

  } catch (error) {
    console.error('Error updating supplier:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}