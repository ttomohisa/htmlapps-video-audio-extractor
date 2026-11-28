'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { publishRelease } = require('../scripts/publish-release.cjs');

const config = { repo: 'owner/repo', version: '1.2.0', commit: 'a'.repeat(40) };
const tag = 'v1.2.0';
const older = 'b'.repeat(40);
const uploads = [
  'dist/index.html#video-audio-extractor.html',
  'dist/index.self-extract.html#video-audio-extractor.self-extract.html',
];
const assets = uploads.map(path => ({ name: path.slice(5).split('#')[0], state: 'uploaded', size: 100 }));
const draft = { target_commitish: config.commit, draft: true, assets: [] };

function repository(state = {}) {
  const writes = [];
  function run(binary, args) {
    if (binary === 'git') {
      assert.deepEqual(args, ['ls-remote', '--tags', 'origin', 'refs/tags/' + tag, 'refs/tags/' + tag + '^{}']);
      return state.tag ? `${older}\trefs/tags/${tag}\n${state.tag}\trefs/tags/${tag}^{}\n` : '';
    }
    assert.equal(binary, 'gh');
    if (args[0] === 'api') {
      if (state.apiError) throw new Error('API unavailable');
      assert.ok(args.includes(`repos/${config.repo}/releases?per_page=100`));
      return state.release ? JSON.stringify(state.release) : '';
    }
    const [group, action, target, repoFlag, repo, ...flags] = args;
    assert.deepEqual([group, target, repoFlag, repo], ['release', tag, '--repo', config.repo]);
    writes.push(action);
    switch (action) {
      case 'create':
        assert.deepEqual(flags, ['--draft', '--target', config.commit, '--title', `Video Audio Extractor ${tag}`, '--generate-notes']);
        assert.equal(state.release, undefined);
        state.release = { ...draft };
        break;
      case 'upload':
        assert.deepEqual(flags, [...uploads, '--clobber']);
        assert.equal(state.release.draft, true);
        state.release.assets = state.partial ? assets.slice(0, 1) : assets;
        break;
      case 'edit':
        assert.deepEqual(flags, ['--draft=false']);
        state.release.draft = false;
        state.tag = config.commit;
        break;
      default: assert.fail(action);
    }
    return '';
  }
  return { publish: () => publishRelease(config, run), writes };
}

test('publishes both verified files at the merge commit and can run again', () => {
  const repo = repository();
  repo.publish();
  repo.publish();
  assert.deepEqual(repo.writes, ['create', 'upload', 'edit']);
});

test('resumes an interrupted draft without publishing a partial upload', () => {
  const state = { partial: true };
  const repo = repository(state);
  assert.throws(repo.publish, /index.self-extract.html/);
  assert.equal(state.release.draft, true);
  state.partial = false;
  repo.publish();
  assert.deepEqual(repo.writes, ['create', 'upload', 'upload', 'edit']);
});

test('a preexisting tag on this merge can still receive its release', () => {
  const repo = repository({ tag: config.commit });
  repo.publish();
  assert.deepEqual(repo.writes, ['create', 'upload', 'edit']);
});

test('a version already tagged on a previous merge is untouched', () => {
  const repo = repository({ tag: older, release: { draft: false, assets } });
  repo.publish();
  assert.deepEqual(repo.writes, []);
});

for (const [message, state, error] of [
  ['a draft belonging to a different commit', { release: { ...draft, target_commitish: older } }, /targets/],
  ['an orphan tag on another commit', { tag: older }, /Re-run the release for that commit/],
  ['a published release with missing files', { tag: config.commit, release: { ...draft, draft: false } }, /incomplete/],
  ['a published release without its tag', { release: { ...draft, draft: false, assets } }, /no matching Git tag/],
  ['an unreadable release list', { apiError: true }, /API unavailable/],
]) {
  test('fails without changing ' + message, () => {
    const repo = repository(state);
    assert.throws(repo.publish, error);
    assert.deepEqual(repo.writes, []);
  });
}
