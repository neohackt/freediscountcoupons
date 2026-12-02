'use strict';

// Served under the admin API as GET /data-export/export.
// Requires a valid Strapi admin session.
module.exports = {
  admin: {
    type: 'admin',
    routes: [
      {
        method: 'GET',
        path: '/export',
        handler: 'data-export.export',
        config: {
          policies: ['admin::isAuthenticatedAdmin'],
        },
      },
    ],
  },
};