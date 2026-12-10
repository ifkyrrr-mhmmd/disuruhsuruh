export const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message.replace(/['"]/g, ''),
      }));

      return res.status(400).json({
        status: 'fail',
        error_code: 'INVARIANT_ERROR',
        message: 'Validasi input gagal',
        errors: details,
      });
    }

    req[property] = value;
    return next();
  };
};

export default validate;
