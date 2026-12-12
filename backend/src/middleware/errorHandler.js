export const errorHandler = (err, req, res, next) => {
  console.error('[API ERROR]', {
    method: req.method,
    url: req.originalUrl,
    message: err.message,
    code: err.code,
  });

  if (err.code === '22P02') {
    return res.status(400).json({ error: 'Invalid input syntax' });
  }
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Duplicate record violates unique constraint' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist' });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: err.message || 'Internal server error',
  });
};