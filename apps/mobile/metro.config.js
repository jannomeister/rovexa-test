const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
config.resolver.disableHierarchicalLookup = true;

const resolveFrom = (name) =>
  path.dirname(
    require.resolve(`${name}/package.json`, {
      paths: [projectRoot, workspaceRoot],
    }),
  );

config.resolver.extraNodeModules = {
  react: resolveFrom('react'),
  'react-dom': resolveFrom('react-dom'),
};

module.exports = config;
