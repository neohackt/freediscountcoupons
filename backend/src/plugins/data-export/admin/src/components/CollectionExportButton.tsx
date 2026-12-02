import { Button } from '@strapi/design-system';
import { Download } from '@strapi/icons';
import { useNavigate } from 'react-router-dom';

const UID_TO_COLLECTION: Record<string, string> = {
  'api::store.store': 'stores',
  'api::coupon.coupon': 'coupons',
  'api::category.category': 'categories',
};

function getCurrentCollection(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/collection-types\/([^/]+)/);
  if (!match) return null;
  const uid = decodeURIComponent(match[1]);
  return UID_TO_COLLECTION[uid] || null;
}

export function CollectionExportButton() {
  const navigate = useNavigate();
  const collection = getCurrentCollection();

  if (!collection) return null;

  return (
    <Button
      variant="secondary"
      size="S"
      startIcon={<Download />}
      onClick={() => navigate(`/plugins/data-export?collection=${collection}`)}
    >
      Export
    </Button>
  );
}