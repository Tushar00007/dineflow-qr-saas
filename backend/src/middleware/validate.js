const ApiError = require('../utils/apiError');
const { sanitizeObject } = require('../utils/sanitize');

function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const raw = req[target];
    const sanitized = sanitizeObject(raw);
    const { error, value } = schema.validate(sanitized, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message.replace(/"/g, '')
      }));
      return next(new ApiError(400, details[0]?.message || 'Validation failed', 'VALIDATION_ERROR', details));
    }

    req[target] = value;
    next();
  };
}

module.exports = { validate };
