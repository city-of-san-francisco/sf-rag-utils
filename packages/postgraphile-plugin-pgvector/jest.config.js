/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: false
      }
    ]
  },
  transformIgnorePatterns: [`/node_modules/(?!.*)`],
  testPathIgnorePatterns: ['node_modules', 'dist']
};
