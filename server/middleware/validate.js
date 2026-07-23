/**
 * Zod validation middleware.
 *
 *   router.post('/login', validate({ body: loginSchema }), login)
 *
 * The parsed result is written back onto the request, so downstream handlers
 * receive coerced, stripped data — `?page=2` arrives as the number 2, and
 * unknown keys are dropped. That last part is the important one: without it
 * a request body of `{ name, role: "admin" }` could smuggle a privilege
 * escalation into a profile update.
 *
 * ZodErrors are thrown and formatted centrally by errorHandler.js.
 */
export const validate = (schemas) => (req, res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.params) req.params = schemas.params.parse(req.params);

    if (schemas.query) {
      // req.query is a getter-only property in Express 5 and cannot be
      // reassigned; mutating in place works on both 4 and 5.
      const parsed = schemas.query.parse(req.query);
      Object.keys(req.query).forEach((k) => delete req.query[k]);
      Object.assign(req.query, parsed);
    }

    next();
  } catch (err) {
    next(err);
  }
};
