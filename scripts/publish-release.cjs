'use strict';

const { execFileSync } = require('node:child_process');

const files = [
  ['index.html', 'video-audio-extractor.html'],
  ['index.self-extract.html', 'video-audio-extractor.self-extract.html'],
];

function verifyAssets(release) {
  for (const [name] of files) {
    if (!release.assets.some(asset => asset.name === name && asset.state === 'uploaded' && asset.size > 0)) {
      throw new Error(`Missing or incomplete release file: ${name}`);
    }
  }
}

function publishRelease({ version, commit, repo }, run = execFileSync) {
  if (!/^\d+\.\d+\.\d+$/.test(version) || !/^[a-f0-9]{40}$/.test(commit) || !repo) {
    throw new Error('Expected a release version, full merge commit SHA and repository.');
  }
  const tag = `v${version}`;
  const ref = `refs/tags/${tag}`;
  const command = (program, args) => run(program, args, { encoding: 'utf8' }).trim();
  const gh = (...args) => command('gh', args);
  const releaseCommand = (action, ...args) => gh('release', action, tag, '--repo', repo, ...args);
  function tagCommit() {
    const refs = command('git', ['ls-remote', '--tags', 'origin', ref, ref + '^{}']);
    const tags = new Map(refs.split(/\r?\n/).map(line => line.split('\t').reverse()));
    return tags.get(ref + '^{}') || tags.get(ref);
  }
  function findRelease() {
    // The authenticated list includes unpublished drafts. An API error must fail the run.
    const match = gh('api', '--paginate', `repos/${repo}/releases?per_page=100`,
      '--jq', `.[] | select(.tag_name == "${tag}") | {draft, target_commitish, assets}`);
    return match ? JSON.parse(match) : null;
  }

  const tagged = tagCommit();
  const existing = findRelease();
  if (existing && !existing.draft) {
    if (!tagged) throw new Error(`Published release ${tag} has no matching Git tag.`);
    verifyAssets(existing);
    return `${tag} is already published at ${tagged} with both HTML files.`;
  }
  if (tagged && tagged !== commit) {
    throw new Error(`Tag ${tag} points to ${tagged} without a complete release. Re-run the release for that commit.`);
  }
  if (existing && existing.target_commitish !== commit) {
    throw new Error(`Draft ${tag} targets ${existing.target_commitish}, expected ${commit}.`);
  }
  if (!existing) {
    releaseCommand('create', '--draft', '--target', commit, '--title', `Video Audio Extractor ${tag}`, '--generate-notes');
  }
  // Replace both files together so a resumed draft contains one consistent build.
  releaseCommand('upload', ...files.map(([name, label]) => `dist/${name}#${label}`), '--clobber');
  const uploaded = findRelease();
  if (!uploaded?.draft || uploaded.target_commitish !== commit) throw new Error(`Expected a draft for ${commit}.`);
  verifyAssets(uploaded);
  releaseCommand('edit', '--draft=false');
  if (tagCommit() !== commit) throw new Error(`Published tag ${tag} does not point to ${commit}.`);
  const published = findRelease();
  if (!published || published.draft) throw new Error(`Release ${tag} is not public.`);
  verifyAssets(published);
  return `Published ${tag} at ${commit} with both HTML files.`;
}

if (require.main === module) {
  console.log(publishRelease({
    version: require('../app.config.json').version,
    commit: process.env.MERGED_COMMIT,
    repo: process.env.GITHUB_REPOSITORY,
  }));
}

module.exports = { publishRelease };
