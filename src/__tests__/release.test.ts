/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';
import { repository } from '../../package.json';

// npm refuses a trusted publish when one of these is wrong, and only a real release shows it.
describe('the npm publish of release.yml', () => {
  const workflow = readFileSync(
    join(__dirname, '../../.github/workflows/release.yml'),
    'utf8'
  );

  it('uses the OIDC token of the run and no npm token', () => {
    expect(workflow).toContain('id-token: write');
    expect(workflow).toContain('environment: npm\n');
    expect(workflow).toMatch(/npm install -g npm@\d+\.\d+\.\d+\n/);
    expect(workflow).toMatch(/npm publish \S+\.tgz --access public\n/);
    expect(workflow).not.toMatch(/NPM_TOKEN|NODE_AUTH_TOKEN/);
  });

  it('has the repository of the trusted publisher in package.json', () => {
    expect(repository.url).toBe(
      'git+https://github.com/Codelloy/codelloy-react-native.git'
    );
  });
});
