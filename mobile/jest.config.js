// Archivo: mobile/jest.config.js
const path = require('path');

module.exports = {
  preset: 'jest-expo',
  resolver: 'react-native-reanimated/jest/resolver',
  rootDir: __dirname,
  testMatch: [
    '<rootDir>/__tests__/**/*.test.[jt]s?(x)',
    '<rootDir>/src/**/*.test.[jt]s?(x)',
  ],
  moduleNameMapper: {
    '^@react-native-async-storage/async-storage$': path.resolve(
      __dirname,
      '__mocks__/async-storage.js',
    ),
    '^axios$': 'axios/dist/node/axios.cjs',
    '^.+\\.svg$': path.resolve(__dirname, '__mocks__/svgMock.tsx'),
  },
  setupFilesAfterEnv: [path.resolve(__dirname, 'jest.setup.js')],
  modulePaths: [path.resolve(__dirname, 'node_modules')],
};
