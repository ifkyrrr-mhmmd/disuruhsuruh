const lettersAndSpaces = /^(?!.*\p{Default_Ignorable_Code_Point})[\p{L} ]+$/u;
const invalidName = 'Nama hanya boleh berisi huruf dan spasi.';
const invalidLength = 'Nama harus terdiri dari 2 sampai 100 karakter.';

export function validatePersonName(value) {
  const name = value.normalize('NFC').trim().replace(/ +/g, ' ');
  if (!name) return { error: 'Nama wajib diisi.' };
  if (!lettersAndSpaces.test(name)) return { error: invalidName };
  if (name.length < 2 || name.length > 100) return { error: invalidLength };
  return { name };
}
