export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, _req, res, _next) {
  const status = err?.statusCode || err?.status || 500;
  const message = err?.message || 'Internal server error.';
  res.status(status).json({ error: message });
}
