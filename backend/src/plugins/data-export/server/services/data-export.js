'use strict';

const XLSX = require('xlsx');

const ALLOWED_COLLECTIONS = ['stores', 'coupons', 'categories'];
const ALLOWED_FORMATS = ['xlsx', 'csv'];
const ALLOWED_STATUSES = ['draft', 'published', 'both'];
const BATCH_SIZE = 100;

const UID_MAP = {
  stores: 'api::store.store',
  coupons: 'api::coupon.coupon',
  categories: 'api::category.category',
};

const POPULATE_MAP = {
  stores: ['logo', 'categories', 'coupons', 'og_image'],
  coupons: ['store', 'categories', 'countries'],
  categories: ['parent', 'stores', 'coupons', 'og_image'],
};

// --- Validation ---

function validateParams(collection, format, status) {
  if (!ALLOWED_COLLECTIONS.includes(collection)) {
    throw new Error(`Invalid collection: ${collection}. Allowed: ${ALLOWED_COLLECTIONS.join(', ')}`);
  }
  if (!ALLOWED_FORMATS.includes(format)) {
    throw new Error(`Invalid format: ${format}. Allowed: ${ALLOWED_FORMATS.join(', ')}`);
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    throw new Error(`Invalid status: ${status}. Allowed: ${ALLOWED_STATUSES.join(', ')}`);
  }
  return { collection, format, status };
}

// --- Safe cell value (formula injection protection) ---

function safeCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    if (/^[=+\-@]/.test(value)) {
      return '\t' + value;
    }
    return value;
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.map(v => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v))).join(', ');
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function formatDate(value) {
  if (!value) return '';
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toISOString();
  } catch {
    return String(value);
  }
}

function mediaUrl(media) {
  if (!media || !media.url) return '';
  const url = media.url;
  if (url.startsWith('http')) return url;
  const base = process.env.PUBLIC_URL || '';
  return base ? `${base}${url}` : url;
}

// --- Flatteners ---

function flattenStore(record) {
  return {
    'Document ID': safeCell(record.documentId),
    'ID': safeCell(record.id),
    'Name': safeCell(record.name),
    'Slug': safeCell(record.slug),
    'Website URL': safeCell(record.website_url),
    'Description': safeCell(record.description),
    'Description HTML': safeCell(record.description_html),
    'FAQs': safeCell(record.faqs),
    'SEO Title': safeCell(record.seo_title),
    'SEO Description': safeCell(record.seo_description),
    'Popular': safeCell(record.is_popular),
    'Featured': safeCell(record.is_featured),
    'Noindex': safeCell(record.noindex),
    'Aliases': safeCell(record.aliases),
    'Categories': Array.isArray(record.categories)
      ? record.categories.map(c => c?.name || c?.slug || '').filter(Boolean).join(', ')
      : '',
    'Logo URL': mediaUrl(record.logo),
    'OG Image URL': mediaUrl(record.og_image),
    'Country': safeCell(record.country),
    'Currency': safeCell(record.currency),
    'Affiliate URL': safeCell(record.affiliate_url),
    'Paid Traffic Enabled': safeCell(record.paid_traffic_enabled),
    'Created At': formatDate(record.createdAt),
    'Updated At': formatDate(record.updatedAt),
    'Published At': formatDate(record.publishedAt),
  };
}

function flattenCoupon(record) {
  return {
    'Document ID': safeCell(record.documentId),
    'ID': safeCell(record.id),
    'Title': safeCell(record.title),
    'Code': safeCell(record.code),
    'Description': safeCell(record.description),
    'Discount Type': safeCell(record.discount_type),
    'Discount Value': safeCell(record.discount_value),
    'Currency': safeCell(record.currency),
    'Discount Text': safeCell(record.discount_text),
    'Affiliate URL': safeCell(record.affiliate_url),
    'Verified': safeCell(record.verified),
    'Verified At': formatDate(record.verified_at),
    'Expires At': formatDate(record.expires_at),
    'Featured': safeCell(record.is_featured),
    'Expired': safeCell(record.is_expired),
    'Success Rate': safeCell(record.success_rate),
    'Times Used': safeCell(record.times_used),
    'Store Name': safeCell(record.store?.name),
    'Store Slug': safeCell(record.store?.slug),
    'Categories': Array.isArray(record.categories)
      ? record.categories.map(c => c?.name || c?.slug || '').filter(Boolean).join(', ')
      : '',
    'Countries': Array.isArray(record.countries)
      ? record.countries.map(c => c?.code || '').filter(Boolean).join(', ')
      : '',
    'Created At': formatDate(record.createdAt),
    'Updated At': formatDate(record.updatedAt),
    'Published At': formatDate(record.publishedAt),
  };
}

function flattenCategory(record) {
  return {
    'Document ID': safeCell(record.documentId),
    'ID': safeCell(record.id),
    'Name': safeCell(record.name),
    'Slug': safeCell(record.slug),
    'Icon': safeCell(record.icon),
    'Description': safeCell(record.description),
    'Parent': safeCell(record.parent?.name || record.parent?.slug),
    'Stores': Array.isArray(record.stores)
      ? record.stores.map(s => s?.name || s?.slug || '').filter(Boolean).join(', ')
      : '',
    'Coupon Count': Array.isArray(record.coupons) ? record.coupons.length : 0,
    'SEO Title': safeCell(record.seo_title),
    'SEO Description': safeCell(record.seo_description),
    'OG Image URL': mediaUrl(record.og_image),
    'Noindex': safeCell(record.noindex),
    'Created At': formatDate(record.createdAt),
    'Updated At': formatDate(record.updatedAt),
    'Published At': formatDate(record.publishedAt),
  };
}

const FLATTENERS = {
  stores: flattenStore,
  coupons: flattenCoupon,
  categories: flattenCategory,
};

// Explicit column headers per collection, in the exact order the flatteners
// emit their keys. Used as the fallback when a collection returns zero
// records, so an empty export still contains a complete header row.
const HEADERS = {
  stores: [
    'Document ID', 'ID', 'Name', 'Slug', 'Website URL', 'Description',
    'Description HTML', 'FAQs', 'SEO Title', 'SEO Description', 'Popular',
    'Featured', 'Noindex', 'Aliases', 'Categories', 'Logo URL',
    'OG Image URL', 'Country', 'Currency', 'Affiliate URL',
    'Paid Traffic Enabled', 'Created At', 'Updated At', 'Published At',
  ],
  coupons: [
    'Document ID', 'ID', 'Title', 'Code', 'Description', 'Discount Type',
    'Discount Value', 'Currency', 'Discount Text', 'Affiliate URL',
    'Verified', 'Verified At', 'Expires At', 'Featured', 'Expired',
    'Success Rate', 'Times Used', 'Store Name', 'Store Slug', 'Categories',
    'Countries', 'Created At', 'Updated At', 'Published At',
  ],
  categories: [
    'Document ID', 'ID', 'Name', 'Slug', 'Icon', 'Description', 'Parent',
    'Stores', 'Coupon Count', 'SEO Title', 'SEO Description', 'OG Image URL',
    'Noindex', 'Created At', 'Updated At', 'Published At',
  ],
};

// --- Main export function ---

async function exportCollection(strapi, params) {
  const { collection, format, status } = validateParams(params.collection, params.format, params.status);

  const uid = UID_MAP[collection];
  const populate = POPULATE_MAP[collection];
  const flattener = FLATTENERS[collection];

  const statusesToFetch = status === 'both'
    ? ['published', 'draft']
    : [status];

  const allRecords = [];
  const seenDocumentIds = new Set();

  for (const s of statusesToFetch) {
    let page = 1;
    const pageSize = BATCH_SIZE;
    let hasMore = true;

    while (hasMore) {
      const filters = {};
      if (params.search && params.search.trim()) {
        const q = params.search.trim();
        if (collection === 'stores') filters.name = { $containsi: q };
        else if (collection === 'coupons') filters.title = { $containsi: q };
        else if (collection === 'categories') filters.name = { $containsi: q };
      }

      const result = await strapi.documents(uid).findMany({
        status: s,
        filters: Object.keys(filters).length > 0 ? filters : undefined,
        populate,
        pagination: { page, pageSize },
        sort: { createdAt: 'desc' },
      });

      const records = Array.isArray(result) ? result : (result?.data || []);
      if (records.length === 0) {
        hasMore = false;
        break;
      }

      for (const record of records) {
        const docId = record.documentId || String(record.id);
        if (status === 'both' && s === 'draft') {
          if (seenDocumentIds.has(docId)) continue; // already have published
        }
        if (status === 'both' && s === 'published') {
          const idx = allRecords.findIndex(r => (r.documentId || String(r.id)) === docId);
          if (idx !== -1) allRecords.splice(idx, 1);
        }
        allRecords.push(record);
        seenDocumentIds.add(docId);
      }

      if (records.length < pageSize) {
        hasMore = false;
      } else {
        page++;
      }
    }
  }

  const rows = allRecords.map(flattener);

  // Generate output
  const XLSX = require('xlsx');
  const headers = rows.length > 0 ? Object.keys(rows[0]) : HEADERS[collection];
  const aoa = [headers];
  for (const row of rows) {
    aoa.push(headers.map(h => row[h]));
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, collection.charAt(0).toUpperCase() + collection.slice(1));

  let buffer;
  let contentType;
  let ext;
  if (format === 'xlsx') {
    buffer = Buffer.from(XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' }));
    contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    ext = 'xlsx';
  } else {
    const csv = XLSX.utils.sheet_to_csv(ws);
    buffer = Buffer.from('\uFEFF' + csv, 'utf-8'); // BOM for Excel UTF-8
    contentType = 'text/csv; charset=utf-8';
    ext = 'csv';
  }

  const date = new Date().toISOString().slice(0, 10);
  const filename = `fdc-${collection}-${date}.${ext}`;

  return { buffer, filename, contentType };
}

module.exports = ({ strapi }) => ({
  exportCollection: (params) => exportCollection(strapi, params),
});