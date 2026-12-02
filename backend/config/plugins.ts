import path from 'path';
import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  'csv-import': {
    enabled: true,
    resolve: './src/plugins/csv-import',
  },
  'data-export': {
    enabled: true,
    resolve: './src/plugins/data-export',
  },
  upload: {
    config: {
      provider: '@strapi/provider-upload-local',
      providerOptions: {
        destination: path.join(__dirname, '..', 'public', 'uploads'),
      },
      responsiveImageFormat: [],
    },
  },
});

export default config;