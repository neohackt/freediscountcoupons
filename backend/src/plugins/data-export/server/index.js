'use strict';

const dataExportController = require('./controllers/data-export');
const routes = require('./routes');

module.exports = {
  register(/* { strapi } */) {},
  bootstrap(/* { strapi } */) {},
  controllers: {
    'data-export': dataExportController,
  },
  routes,
  services: {
    'data-export': require('./services/data-export'),
  },
};