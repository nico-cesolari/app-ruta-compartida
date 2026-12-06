/**
 * Archivo: mobile/.eslintrc.js
 * Responsabilidad: Configura ESLint para todo el código JS/TS de la app móvil.
 * Diseño de sistemas: Una sola política de calidad compartida por ambas plataformas.
 * Principio SOLID: SRP: concentra las reglas de análisis estático.
 */
module.exports = {
  root: true,
  extends: 'expo',
  overrides: [
    {
      files: ['**/*.config.js', '**/*.cjs', 'scripts/**/*.{js,cjs}'],
      env: { node: true },
    },
    {
      files: [
        'jest.config.js',
        'jest.setup.js',
        '**/__tests__/**/*.{js,jsx,ts,tsx}',
        '**/*.test.{js,jsx,ts,tsx}',
        '**/__mocks__/**/*.js',
      ],
      env: { jest: true, node: true },
    },
  ],
};
