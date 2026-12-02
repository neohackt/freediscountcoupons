import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Page, Layouts, useFetchClient, useNotification } from '@strapi/strapi/admin';
import {
  Box,
  Button,
  Flex,
  Grid,
  SingleSelect,
  SingleSelectOption,
  Typography,
  Loader,
} from '@strapi/design-system';
import { Download } from '@strapi/icons';

type Collection = 'stores' | 'coupons' | 'categories';
type Format = 'xlsx' | 'csv';
type Status = 'published' | 'draft' | 'both';

const COLLECTIONS: { value: Collection; label: string }[] = [
  { value: 'stores', label: 'Stores' },
  { value: 'coupons', label: 'Coupons' },
  { value: 'categories', label: 'Categories' },
];

const FORMATS: { value: Format; label: string }[] = [
  { value: 'xlsx', label: 'Excel (.xlsx)' },
  { value: 'csv', label: 'CSV (.csv)' },
];

const STATUSES: { value: Status; label: string }[] = [
  { value: 'published', label: 'Published only' },
  { value: 'draft', label: 'Draft only' },
  { value: 'both', label: 'Both (draft + published)' },
];

function parseCollectionFromUrl(): Collection | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const c = params.get('collection');
  if (c === 'stores' || c === 'coupons' || c === 'categories') return c;
  return null;
}

export const ExportDataPage = () => {
  const { get } = useFetchClient();
  const { toggleNotification } = useNotification();
  const navigate = useNavigate();

  const [collection, setCollection] = useState<Collection>(parseCollectionFromUrl() || 'stores');
  const [format, setFormat] = useState<Format>('xlsx');
  const [status, setStatus] = useState<Status>('published');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Collection is parsed from URL on mount via parseCollectionFromUrl() above.

  const handleExport = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('collection', collection);
      params.set('format', format);
      params.set('status', status);
      if (search.trim()) params.set('search', search.trim());

      const { data, headers } = await get(`/data-export/export?${params.toString()}`, {
        responseType: 'blob',
      });

      // Determine filename from Content-Disposition or fallback
      let filename = `fdc-${collection}-${new Date().toISOString().slice(0, 10)}.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
      const cd = headers?.get?.('Content-Disposition') || headers?.['content-disposition'];
      if (cd) {
        const match = cd.match(/filename="?([^"]+)"?/);
        if (match) filename = match[1];
      }

      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toggleNotification({
        type: 'success',
        message: `Export completed: ${filename}`,
      });
    } catch (err: any) {
      toggleNotification({
        type: 'warning',
        message: err?.message || 'Export failed. Please try again.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Page.Main>
      <Page.Title>Export Data</Page.Title>
      <Layouts.Header
        title="Export Data"
        subtitle="Download CMS data as Excel or CSV files"
      />
      <Layouts.Content>
        <Box padding={4} background="neutral0" hasRadius shadow="filterShadow">
          <Flex direction="column" gap={4} alignItems="stretch">
            <Typography variant="omega" fontWeight="bold">
              Export Configuration
            </Typography>

            <Grid.Root gap={4}>
              <Grid.Item col={6} s={12}>
                <SingleSelect
                  label="Collection"
                  value={collection}
                  onChange={(v: string) => setCollection(v as Collection)}
                  disabled={isLoading}
                >
                  {COLLECTIONS.map(c => (
                    <SingleSelectOption key={c.value} value={c.value}>{c.label}</SingleSelectOption>
                  ))}
                </SingleSelect>
              </Grid.Item>

              <Grid.Item col={6} s={12}>
                <SingleSelect
                  label="Format"
                  value={format}
                  onChange={(v: string) => setFormat(v as Format)}
                  disabled={isLoading}
                >
                  {FORMATS.map(f => (
                    <SingleSelectOption key={f.value} value={f.value}>{f.label}</SingleSelectOption>
                  ))}
                </SingleSelect>
              </Grid.Item>

              <Grid.Item col={6} s={12}>
                <SingleSelect
                  label="Publication Status"
                  value={status}
                  onChange={(v: string) => setStatus(v as Status)}
                  disabled={isLoading}
                >
                  {STATUSES.map(s => (
                    <SingleSelectOption key={s.value} value={s.value}>{s.label}</SingleSelectOption>
                  ))}
                </SingleSelect>
              </Grid.Item>

              <Grid.Item col={6} s={12}>
                <Box>
                  <Typography variant="pi" fontWeight="bold" textColor="neutral800">
                    Search (optional)
                  </Typography>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by name or title..."
                    disabled={isLoading}
                    style={{ width: '100%', padding: '8px', marginTop: '4px', border: '1px solid #dcdce4', borderRadius: '4px' }}
                  />
                </Box>
              </Grid.Item>
            </Grid.Root>

            <Box paddingTop={2}>
              <Typography variant="pi" textColor="neutral600">
                This export includes all matching records for the selected collection, format, and publication status.
                Relations and media URLs are included. Large exports may take a few moments.
              </Typography>
            </Box>

            <Flex justifyContent="flex-start">
              <Button
                variant="default"
                size="L"
                startIcon={isLoading ? <Loader small /> : <Download />}
                onClick={handleExport}
                disabled={isLoading}
              >
                {isLoading ? 'Exporting...' : 'Export'}
              </Button>
            </Flex>
          </Flex>
        </Box>
      </Layouts.Content>
    </Page.Main>
  );
};