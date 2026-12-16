import Joi from 'joi';

const lettersAndSpaces = /^(?!.*\p{Default_Ignorable_Code_Point})[\p{L} ]+$/u;
const invalidName = 'Nama hanya boleh berisi huruf dan spasi.';
const invalidLength = 'Nama harus terdiri dari 2 sampai 100 karakter.';

export const personName = Joi.string()
  .normalize('NFC')
  .trim()
  .replace(/ +/g, ' ')
  .min(2)
  .max(100)
  .pattern(lettersAndSpaces)
  .messages({
    'string.base': invalidName,
    'string.pattern.base': invalidName,
    'string.min': invalidLength,
    'string.max': invalidLength,
    'string.empty': 'Nama wajib diisi.',
    'any.required': 'Nama wajib diisi.',
  });
