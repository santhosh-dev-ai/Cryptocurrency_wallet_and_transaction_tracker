/**
 * Security middleware containing NoSQL injection and XSS filters.
 */

// Recursive NoSQL injection sanitization
const sanitizeNoSql = (obj) => {
  if (obj && typeof obj === 'object') {
    for (const key in obj) {
      if (key.startsWith('$')) {
        delete obj[key];
      } else {
        sanitizeNoSql(obj[key]);
      }
    }
  }
};

exports.noSqlInjectionPrevent = (req, res, next) => {
  if (req.body) sanitizeNoSql(req.body);
  if (req.query) sanitizeNoSql(req.query);
  if (req.params) sanitizeNoSql(req.params);
  next();
};

// Recursive HTML escaping for basic XSS prevention
const escapeHtmlString = (val) => {
  if (typeof val === 'string') {
    return val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }
  return val;
};

const sanitizeXss = (obj) => {
  if (obj && typeof obj === 'object') {
    for (const key in obj) {
      if (typeof obj[key] === 'string') {
        obj[key] = escapeHtmlString(obj[key]);
      } else if (typeof obj[key] === 'object') {
        sanitizeXss(obj[key]);
      }
    }
  }
};

exports.xssPrevent = (req, res, next) => {
  if (req.body) sanitizeXss(req.body);
  if (req.query) sanitizeXss(req.query);
  if (req.params) sanitizeXss(req.params);
  next();
};
