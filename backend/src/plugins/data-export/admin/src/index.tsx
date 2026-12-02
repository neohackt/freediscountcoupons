import { Download } from '@strapi/icons';

import pluginId from './pluginId';
import { CollectionExportButton } from './components/CollectionExportButton';

export default {
  register(app: any) {
    app.addMenuLink({
      to: `/plugins/${pluginId}`,
      icon: Download,
      intlLabel: {
        id: `${pluginId}.plugin.name`,
        defaultMessage: 'Export Data',
      },
      Component: async () => {
        const { ExportDataPage } = await import('./pages/ExportDataPage');
        return ExportDataPage;
      },
    });

    // Inject Export button into Content Manager list view actions.
    // The button navigates to the central Export Data page with the
    // current collection pre-selected. It does not export directly.
    try {
      const cm = app.getPlugin('content-manager');
      if (cm && typeof cm.injectComponent === 'function') {
        cm.injectComponent('listView', 'actions', {
          name: 'data-export-list-button',
          Component: CollectionExportButton,
        });
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('[data-export] Could not inject collection-level button:', e);
    }

    app.registerPlugin({
      id: pluginId,
      name: pluginId,
    });
  },

  bootstrap() {},
};