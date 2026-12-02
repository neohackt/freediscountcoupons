'use strict';

/**
 * Admin-session entry point to the data export service.
 *
 * This controller contains no export logic of its own: it delegates to the
 * shared data-export service, so the admin UI and any future callers
 * execute the exact same code path.
 * Authentication is enforced by the route (admin session via
 * `admin::isAuthenticatedAdmin`).
 */
module.exports = ({ strapi }) => ({
  async export(ctx) {
    try {
      const service = strapi.plugin('data-export').service('data-export');
      const { collection, format, status, search } = ctx.query || {};

      const result = await service.exportCollection({
        collection,
        format,
        status,
        search: typeof search === 'string' ? search : undefined,
      });

      ctx.set('Content-Type', result.contentType);
      ctx.set('Content-Disposition', `attachment; filename="${result.filename}"`);
      ctx.set('Content-Length', String(result.buffer.length));
      ctx.body = result.buffer;
    } catch (err) {
      strapi.log?.error?.(`[DataExport] ${err?.message || err}`);
      ctx.status = 400;
      ctx.body = { error: err?.message || 'Export failed' };
    }
  },
});